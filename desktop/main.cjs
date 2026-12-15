// SPDX-License-Identifier: LicenseRef-Eunhye-Proprietary
// Copyright (c) 2026 은혜로운 예배
"use strict";

const path = require("path");
const { app, BrowserWindow, dialog, ipcMain, Menu, safeStorage, shell } = require("electron");
const { createOutputServer, privateAddresses, DEFAULT_PORT } = require("./output-server.cjs");
const { createAdvertiser, createBrowser } = require("./discovery.cjs");
const { createStaticServer } = require("./static-server.cjs");
const store = require("./store.cjs");
const { cleanHost } = require("./host.cjs");
const library = require("./library-folders.cjs");

const MODE = resolveMode(process.argv);
const DISPLAY = resolveDisplay(process.argv);

if (MODE === "output") {
  Menu.setApplicationMenu(null);
}

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {ReturnType<typeof createOutputServer> | null} */
let outputServer = null;
/** @type {ReturnType<typeof createAdvertiser> | null} */
let advertiser = null;
/** @type {ReturnType<typeof createBrowser> | null} */
let browser = null;
/** @type {ReturnType<typeof createStaticServer> | null} */
let staticServer = null;
let appBase = "";
let peers = [];
let outputStatus = { clients: 0, host: "", port: DEFAULT_PORT, authRequired: true };
let lanAuthToken = "";

function resolveMode(argv) {
  const arg = argv.find((item) => item.startsWith("--mode="));
  if (arg?.endsWith("output")) return "output";
  if (argv.includes("--output")) return "output";
  return "operator";
}

function resolveDisplay(argv) {
  const arg = argv.find((item) => item.startsWith("--display="));
  if (arg?.endsWith("overlay")) return "overlay";
  if (argv.includes("--overlay")) return "overlay";
  return "main";
}

function outDir() {
  return path.join(__dirname, "..", "out");
}

async function resolveAppBase() {
  if (process.env.ELECTRON_START_URL) return process.env.ELECTRON_START_URL.replace(/\/$/, "");
  staticServer = createStaticServer(outDir());
  const port = await staticServer.listen(0);
  return `http://127.0.0.1:${port}`;
}

function createWindow() {
  const isOutput = MODE === "output";
  const overlay = isOutput && DISPLAY === "overlay";
  mainWindow = new BrowserWindow({
    width: overlay ? 1280 : 1440,
    height: overlay ? 720 : 900,
    minWidth: 800,
    minHeight: 500,
    title: isOutput ? "은혜로운 예배 송출" : "은혜로운 예배",
    autoHideMenuBar: true,
    frame: !overlay,
    transparent: overlay,
    backgroundColor: overlay ? "#00000000" : "#1b3a32",
    fullscreen: isOutput && !overlay,
    alwaysOnTop: overlay,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      // preload는 contextBridge·ipcRenderer만 씀. 회귀: 라이브러리 폴더 선택·LAN IPC·세션 암호 저장.
      sandbox: true,
    },
  });

  if (isOutput) {
    mainWindow.setMenuBarVisibility(false);
    if (overlay && process.platform === "darwin") {
      mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      mainWindow.setWindowButtonVisibility(false);
    }
    mainWindow.loadURL(`${appBase}/receive/?mode=${DISPLAY}`);
  } else {
    mainWindow.loadURL(`${appBase}/`);
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function bindIpc() {
  ipcMain.handle("desktop:mode", () => ({
    app: MODE,
    display: DISPLAY,
    port: DEFAULT_PORT,
  }));
  ipcMain.handle("desktop:getOutputHost", () => store.getOutputHost());
  ipcMain.handle("desktop:setOutputHost", (_event, host) => store.setOutputHost(host));
  ipcMain.handle("desktop:getLanAuthToken", () => {
    lanAuthToken = store.getLanAuthToken();
    return lanAuthToken;
  });
  ipcMain.handle("desktop:setLanAuthToken", (_event, token) => {
    lanAuthToken = store.setLanAuthToken(token);
    return lanAuthToken;
  });
  ipcMain.handle("desktop:listPeers", () => peers);
  ipcMain.handle("desktop:refreshPeers", () => {
    browser?.start();
    return peers;
  });
  ipcMain.handle("desktop:localAddresses", () => privateAddresses());
  ipcMain.handle("desktop:outputStatus", () => outputStatus);
  ipcMain.handle("desktop:pushLines", (_event, payload) => {
    if (!outputServer || !payload || typeof payload !== "object") return false;
    outputServer.pushLines(payload.serviceId, payload.lines, payload.seq, payload.style);
    return true;
  });
  ipcMain.handle("desktop:getLibraryFolders", () => store.getLibraryFolders());
  ipcMain.handle("desktop:setLibraryFolder", (_event, slot, folderPath) => store.setLibraryFolder(slot, folderPath));
  ipcMain.handle("desktop:setLibraryFolders", (_event, next) => store.setLibraryFolders(next));
  ipcMain.handle("desktop:libraryFolderView", (_event, slot) => store.libraryFolderView(slot));
  ipcMain.handle("desktop:listLibraryTxt", (_event, slot) => store.listLibraryTxt(slot));
  ipcMain.handle("desktop:readLibraryTxt", (_event, slot, fileName) => {
    const buf = store.readLibraryTxt(slot, fileName);
    return buf ? new Uint8Array(buf) : null;
  });
  ipcMain.handle("desktop:writeLibraryTxt", (_event, slot, fileName, text) => store.writeLibraryTxt(slot, fileName, text));
  ipcMain.handle("desktop:pickLibraryFolder", async (event, slot) => {
    const key = library.cleanSlot(slot);
    if (!key) return store.libraryFolderView("");
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = await dialog.showOpenDialog(win || undefined, {
      title: "라이브러리 폴더 선택",
      properties: ["openDirectory"],
    });
    if (result.canceled || !result.filePaths[0]) return store.libraryFolderView(key);
    store.setLibraryFolder(key, result.filePaths[0]);
    return store.libraryFolderView(key);
  });
  ipcMain.handle("desktop:secureGet", (_event, key) => store.secureGet(key, safeStorage));
  ipcMain.handle("desktop:secureSet", (_event, key, value) => store.secureSet(key, value, safeStorage));
  ipcMain.handle("desktop:secureRemove", (_event, key) => store.secureRemove(key));
}

async function startOutputSide() {
  lanAuthToken = store.ensureLanAuthToken();
  outputServer = createOutputServer({
    port: DEFAULT_PORT,
    authToken: lanAuthToken,
    onLines: (payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("desktop:lines", payload);
      }
    },
    onStatus: (status) => {
      outputStatus = status;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("desktop:output-status", status);
      }
    },
  });
  await outputServer.listen();
  outputStatus = {
    clients: 0,
    host: outputServer.preferredHost(),
    port: DEFAULT_PORT,
    authRequired: true,
  };
  advertiser = createAdvertiser({ port: DEFAULT_PORT, name: `은혜로운 예배 송출` });
  advertiser.start();
}

/** 조작 앱도 18765를 열어 크롬 폴백이 같은 프로토콜로 받게 한다. mDNS 광고는 하지 않는다. */
async function startOperatorPublisher() {
  try {
    lanAuthToken = store.ensureLanAuthToken();
    outputServer = createOutputServer({
      port: DEFAULT_PORT,
      authToken: lanAuthToken,
      onStatus: (status) => {
        outputStatus = status;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("desktop:output-status", status);
        }
      },
    });
    await outputServer.listen();
    outputStatus = {
      clients: 0,
      host: outputServer.preferredHost(),
      port: DEFAULT_PORT,
      authRequired: true,
    };
  } catch (error) {
    outputServer = null;
    console.warn("크롬 송출 대기 포트를 열지 못했습니다.", error);
  }
}

function startOperatorSide() {
  browser = createBrowser({
    onUpdate: (list) => {
      peers = list;
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("desktop:peers", list);
      }
    },
  });
  browser.start();
  const saved = store.getOutputHost();
  if (saved) peers = [{ host: saved, port: DEFAULT_PORT, name: saved }];
}

app.whenReady().then(async () => {
  store.ensureLibraryMigrated();
  bindIpc();
  appBase = await resolveAppBase();
  if (MODE === "output") await startOutputSide();
  else {
    await startOperatorPublisher();
    startOperatorSide();
  }
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  advertiser?.stop();
  browser?.stop();
  outputServer?.close();
  staticServer?.close();
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  advertiser?.stop();
  browser?.stop();
  outputServer?.close();
  staticServer?.close();
});

// Keep a reference so tooling can import helpers in tests without launching Electron.
module.exports = { resolveMode, resolveDisplay, cleanHost, DEFAULT_PORT };
