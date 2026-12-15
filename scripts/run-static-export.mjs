import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// Capacitor·데스크톱·Surge는 항상 out/ 정적보내기만 쓴다.
// NEXT_SERVER=1 은 start:server 전용. 그 밖에서는 STATIC_EXPORT를 강제로 켠다.
if (process.env.NEXT_SERVER === "1") {
  console.error("run-static-export: NEXT_SERVER=1 에서는 쓸 수 없습니다. npm run start:server 를 쓰세요.");
  process.exit(1);
}

const root = process.cwd();
const apiDir = path.join(root, "app", "api");
const stashDir = path.join(root, ".api-stash-during-export");
let stashed = false;

function stashApiRoutes() {
  if (!fs.existsSync(apiDir)) return;
  if (fs.existsSync(stashDir)) {
    fs.rmSync(stashDir, { recursive: true, force: true });
  }
  fs.renameSync(apiDir, stashDir);
  stashed = true;
  console.log("정적보내기: app/api 를 잠시 치웁니다(서버 라우트는 NEXT_SERVER=1 전용).");
}

function restoreApiRoutes() {
  if (!stashed) return;
  if (fs.existsSync(apiDir)) {
    fs.rmSync(apiDir, { recursive: true, force: true });
  }
  if (fs.existsSync(stashDir)) {
    fs.renameSync(stashDir, apiDir);
  }
  stashed = false;
}

stashApiRoutes();
const env = { ...process.env, STATIC_EXPORT: "1", NEXT_SERVER: "0" };
let status = 1;
try {
  const result = spawnSync("npx", ["next", "build"], { stdio: "inherit", env, shell: process.platform === "win32" });
  status = result.status ?? 1;
  if (status === 0) {
    const check = spawnSync(process.execPath, [path.join(root, "scripts", "check-desktop-env.mjs"), "--after-export"], {
      stdio: "inherit",
      env,
    });
    status = check.status ?? 1;
  }
} finally {
  restoreApiRoutes();
}

process.exit(status);
