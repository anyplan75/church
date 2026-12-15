import { createRequire } from "node:module";
import WebSocket from "ws";

const require = createRequire(import.meta.url);
const { createOutputServer } = require("../desktop/output-server.cjs");
const { linesPayload, parseMessage, authPayload } = require("../desktop/protocol.cjs");

const token = "smoke-token-1";
const server = createOutputServer({ port: 18766, authToken: token });
await server.listen();

const received = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("timeout")), 4000);
  const socket = new WebSocket("ws://127.0.0.1:18766");
  let ready = false;
  socket.on("open", () => {
    socket.send(authPayload(token));
  });
  socket.on("message", (raw) => {
    const message = parseMessage(raw.toString());
    if (message?.type === "need_auth") {
      socket.send(authPayload(token));
      return;
    }
    if (message?.type === "auth_ok" || message?.type === "ready") {
      if (ready) return;
      ready = true;
      socket.send(linesPayload("svc-smoke", ["첫째 줄", "둘째 줄"], 1));
      return;
    }
    if (message?.type === "lines" && message.lines[0] === "첫째 줄") {
      clearTimeout(timer);
      socket.close();
      resolve(message.lines);
    }
  });
  socket.on("error", reject);
});

// 인증 없으면 거부되는지 확인
const rejected = await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error("unauth timeout")), 4000);
  const socket = new WebSocket("ws://127.0.0.1:18766");
  socket.on("message", (raw) => {
    const message = parseMessage(raw.toString());
    if (message?.type === "need_auth") {
      socket.send(JSON.stringify({ type: "auth", token: "wrong" }));
      return;
    }
    if (message?.type === "auth_fail") {
      clearTimeout(timer);
      resolve(true);
    }
  });
  socket.on("close", () => {
    clearTimeout(timer);
    resolve(true);
  });
  socket.on("error", () => {
    clearTimeout(timer);
    resolve(true);
  });
});

server.close();
if (received[1] !== "둘째 줄") throw new Error("bad lines");
if (!rejected) throw new Error("expected auth reject");
console.log("lan-link smoke ok", received.join(" / "), "auth-reject ok");
