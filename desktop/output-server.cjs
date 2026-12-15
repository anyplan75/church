// SPDX-License-Identifier: LicenseRef-Eunhye-Proprietary
// Copyright (c) 2026 은혜로운 예배
"use strict";

const crypto = require("crypto");
const http = require("http");
const os = require("os");
const { WebSocketServer } = require("ws");
const { DEFAULT_PORT, AUTH_TIMEOUT_MS, parseMessage, linesPayload, cleanToken } = require("./protocol.cjs");
const { cleanHost, isPrivateIpv4 } = require("./host.cjs");

function privateAddresses() {
  const found = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const item of list) {
      if (item.family !== "IPv4" && item.family !== 4) continue;
      if (item.internal) continue;
      if (!isPrivateIpv4(item.address)) continue;
      found.push(item.address);
    }
  }
  return found;
}

function tokensMatch(expected, provided) {
  const left = cleanToken(expected);
  const right = cleanToken(provided);
  if (!left || !right || left.length !== right.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(left), Buffer.from(right));
  } catch {
    return false;
  }
}

function createOutputServer({ port = DEFAULT_PORT, authToken = "", onLines, onStatus } = {}) {
  let latest = { serviceId: "", lines: [], seq: 0, style: undefined };
  let clients = 0;
  const requiredToken = cleanToken(authToken);

  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("은혜로운 예배 송출");
  });

  const wss = new WebSocketServer({ server });

  function authedClients() {
    return [...wss.clients].filter((client) => client.readyState === 1 && client.__eunhyeAuthed);
  }

  function broadcastLines() {
    const out = linesPayload(latest.serviceId, latest.lines, latest.seq, latest.style);
    for (const client of authedClients()) client.send(out);
  }

  function acceptClient(socket) {
    if (socket.__eunhyeAuthed) return;
    socket.__eunhyeAuthed = true;
    if (socket.__eunhyeAuthTimer) {
      clearTimeout(socket.__eunhyeAuthTimer);
      socket.__eunhyeAuthTimer = null;
    }
    try {
      socket.send(JSON.stringify({ type: "auth_ok" }));
    } catch {
      /* ignore */
    }
    if (latest.seq > 0) {
      try {
        socket.send(linesPayload(latest.serviceId, latest.lines, latest.seq, latest.style));
      } catch {
        /* ignore */
      }
    } else {
      try {
        socket.send(JSON.stringify({ type: "ready" }));
      } catch {
        /* ignore */
      }
    }
  }

  function rejectClient(socket) {
    try {
      socket.send(JSON.stringify({ type: "auth_fail" }));
    } catch {
      /* ignore */
    }
    try {
      socket.close();
    } catch {
      /* ignore */
    }
  }

  wss.on("connection", (socket) => {
    clients += 1;
    socket.__eunhyeAuthed = false;
    onStatus?.({ clients, host: preferredHost(), port, authRequired: Boolean(requiredToken) });

    if (!requiredToken) {
      // 토큰이 비어 있으면 개발·스모크용으로만 열린다. 데스크톱은 항상 토큰을 넣는다.
      acceptClient(socket);
    } else {
      try {
        socket.send(JSON.stringify({ type: "need_auth" }));
      } catch {
        /* ignore */
      }
      socket.__eunhyeAuthTimer = setTimeout(() => {
        if (!socket.__eunhyeAuthed) rejectClient(socket);
      }, AUTH_TIMEOUT_MS);
    }

    socket.on("message", (raw) => {
      const message = parseMessage(raw.toString());
      if (!message) return;

      if (message.type === "auth" || (message.type === "hello" && message.token)) {
        const token = message.type === "auth" ? message.token : message.token;
        if (!requiredToken || tokensMatch(requiredToken, token)) acceptClient(socket);
        else rejectClient(socket);
        return;
      }

      if (message.type === "hello") {
        // 토큰 없는 hello는 인증 전이면 무시한다.
        return;
      }

      if (message.type === "ping") {
        if (!socket.__eunhyeAuthed) return;
        socket.send(JSON.stringify({ type: "pong" }));
        return;
      }

      if (!socket.__eunhyeAuthed) return;
      if (message.type !== "lines") return;
      if (message.seq > 0 && message.seq < latest.seq) return;
      latest = {
        serviceId: message.serviceId,
        lines: message.lines,
        seq: message.seq || latest.seq + 1,
        style: message.style,
      };
      onLines?.(latest);
      broadcastLines();
    });

    socket.on("close", () => {
      if (socket.__eunhyeAuthTimer) {
        clearTimeout(socket.__eunhyeAuthTimer);
        socket.__eunhyeAuthTimer = null;
      }
      clients = Math.max(0, clients - 1);
      onStatus?.({ clients, host: preferredHost(), port, authRequired: Boolean(requiredToken) });
    });
  });

  function preferredHost() {
    return privateAddresses()[0] || "";
  }

  function listen() {
    return new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "0.0.0.0", () => {
        server.off("error", reject);
        resolve({ port, hosts: privateAddresses() });
      });
    });
  }

  function close() {
    for (const client of wss.clients) {
      if (client.__eunhyeAuthTimer) clearTimeout(client.__eunhyeAuthTimer);
      client.close();
    }
    wss.close();
    server.close();
  }

  function pushLines(serviceId, lines, seq, style) {
    latest = {
      serviceId: String(serviceId ?? ""),
      lines: Array.isArray(lines) ? lines : [],
      seq: typeof seq === "number" && seq > 0 ? seq : latest.seq + 1,
      style,
    };
    onLines?.(latest);
    broadcastLines();
  }

  return { listen, close, pushLines, preferredHost, port: () => port, authToken: () => requiredToken };
}

module.exports = { createOutputServer, privateAddresses, DEFAULT_PORT, cleanHost, tokensMatch };
