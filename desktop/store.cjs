"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { app } = require("electron");
const { cleanHost } = require("./host.cjs");
const { cleanToken } = require("./protocol.cjs");
const library = require("./library-folders.cjs");

let migratedLibrary = false;

function storePath() {
  return path.join(app.getPath("userData"), "eunhye-desktop.json");
}

function readStore() {
  try {
    const raw = fs.readFileSync(storePath(), "utf8");
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return {};
    return data;
  } catch {
    return {};
  }
}

function writeStore(next) {
  const dir = path.dirname(storePath());
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(storePath(), JSON.stringify(next, null, 2), "utf8");
}

function ensureLibraryMigrated() {
  if (migratedLibrary) return;
  migratedLibrary = true;
  try {
    library.migrateLibraryFolders({
      userDataDir: app.getPath("userData"),
      packaged: app.isPackaged,
      execPath: process.execPath,
      platform: process.platform,
      cwd: process.cwd(),
    });
  } catch (error) {
    console.warn("라이브러리 폴더 이전(Migration)에 실패했습니다.", error);
  }
}

function getOutputHost() {
  return cleanHost(readStore().outputHost);
}

function setOutputHost(value) {
  const host = cleanHost(value);
  const current = readStore();
  if (host) current.outputHost = host;
  else delete current.outputHost;
  writeStore(current);
  return host;
}

/** LAN 송출 페어링 코드(공유 비밀). 없으면 만들고 저장한다. */
function ensureLanAuthToken() {
  const current = readStore();
  const existing = cleanToken(current.lanAuthToken);
  if (existing) return existing;
  const created = cleanToken(crypto.randomBytes(6).toString("base64url"));
  current.lanAuthToken = created;
  writeStore(current);
  return created;
}

function getLanAuthToken() {
  return ensureLanAuthToken();
}

function setLanAuthToken(value) {
  const token = cleanToken(value);
  const current = readStore();
  if (token) current.lanAuthToken = token;
  else delete current.lanAuthToken;
  writeStore(current);
  return token || ensureLanAuthToken();
}

function getDisplayMode() {
  const mode = readStore().displayMode;
  return mode === "overlay" ? "overlay" : "main";
}

function setDisplayMode(value) {
  const current = readStore();
  current.displayMode = value === "overlay" ? "overlay" : "main";
  writeStore(current);
  return current.displayMode;
}

function getLibraryFolders() {
  ensureLibraryMigrated();
  return library.getLibraryFolders(storePath());
}

function setLibraryFolder(slot, folderPath) {
  ensureLibraryMigrated();
  return library.setLibraryFolder(storePath(), slot, folderPath);
}

function setLibraryFolders(next) {
  ensureLibraryMigrated();
  return library.setLibraryFolders(storePath(), next);
}

function libraryFolderView(slot) {
  const folders = getLibraryFolders();
  const key = library.cleanSlot(slot);
  if (!key) return library.summarizeFolder("");
  return library.summarizeFolder(folders[key] || "");
}

function listLibraryTxt(slot) {
  const folders = getLibraryFolders();
  const key = library.cleanSlot(slot);
  if (!key) return [];
  return library.listTxtNames(folders[key] || "");
}

function readLibraryTxt(slot, fileName) {
  const folders = getLibraryFolders();
  const key = library.cleanSlot(slot);
  if (!key) return null;
  const buf = library.readTxtFile(folders[key] || "", fileName);
  return buf ? Buffer.from(buf) : null;
}

function writeLibraryTxt(slot, fileName, text) {
  const folders = getLibraryFolders();
  const key = library.cleanSlot(slot);
  if (!key) return false;
  return library.writeTxtFile(folders[key] || "", fileName, text);
}

function secureFilePath(key) {
  const safe = String(key || "")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 64);
  if (!safe) throw new Error("empty secure key");
  return path.join(app.getPath("userData"), `eunhye-secure-${safe}.bin`);
}

/** Electron safeStorage로 세션 등 민감 문자열을 암호화해 저장한다. */
function secureGet(key, safeStorageApi) {
  try {
    const file = secureFilePath(key);
    if (!fs.existsSync(file)) return null;
    const buf = fs.readFileSync(file);
    if (!buf.length) return null;
    if (safeStorageApi?.isEncryptionAvailable?.()) {
      return safeStorageApi.decryptString(buf);
    }
    return buf.toString("utf8");
  } catch {
    return null;
  }
}

function secureSet(key, value, safeStorageApi) {
  const text = typeof value === "string" ? value : "";
  const file = secureFilePath(key);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!text) {
    try {
      fs.unlinkSync(file);
    } catch {
      /* ignore */
    }
    return true;
  }
  if (safeStorageApi?.isEncryptionAvailable?.()) {
    fs.writeFileSync(file, safeStorageApi.encryptString(text));
  } else {
    fs.writeFileSync(file, text, "utf8");
  }
  return true;
}

function secureRemove(key) {
  try {
    fs.unlinkSync(secureFilePath(key));
  } catch {
    /* ignore */
  }
  return true;
}

module.exports = {
  getOutputHost,
  setOutputHost,
  getLanAuthToken,
  setLanAuthToken,
  ensureLanAuthToken,
  getDisplayMode,
  setDisplayMode,
  readStore,
  storePath,
  getLibraryFolders,
  setLibraryFolder,
  setLibraryFolders,
  libraryFolderView,
  listLibraryTxt,
  readLibraryTxt,
  writeLibraryTxt,
  ensureLibraryMigrated,
  secureGet,
  secureSet,
  secureRemove,
};
