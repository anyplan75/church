#!/usr/bin/env node
/**
 * 데스크톱·모바일 정적 빌드 점검.
 * - 기본: NEXT_PUBLIC Firebase 공개 설정 존재, 서버 비밀이 NEXT_PUBLIC_ 으로 새지 않음
 * - --after-export: out/ 에 서버 비밀 문자열·소스맵(.map)이 없는지
 * 값은 출력하지 않습니다.
 */
import fs from "fs";
import path from "path";

const root = process.cwd();
const afterExport = process.argv.includes("--after-export");

const requiredPublic = ["NEXT_PUBLIC_FIREBASE_API_KEY", "NEXT_PUBLIC_FIREBASE_DATABASE_URL"];

/** NEXT_PUBLIC_ 로 올리면 안 되는 서버 전용 이름. (지도 공개 키 레거시는 별도 문서·리퍼러 제한) */
const neverPublicSecretNames = [
  "FIREBASE_TOKEN",
  "FIREBASE_SERVICE_ACCOUNT_JSON",
  "GOOGLE_APPLICATION_CREDENTIALS",
  "GOOGLE_ACCESS_TOKEN",
  "N8N_API_KEY",
  "GITHUB_PAT",
  "CRON_SECRET",
  "DATABASE_URL",
  "QT_OCR_API_KEY",
  "YOUTUBE_API_KEY",
];

/** out/ 에 값이 들어가면 안 되는 서버 env 이름(지도 서버 키 포함). */
const serverValueNames = [
  ...neverPublicSecretNames,
  "MAPBOX_ACCESS_TOKEN",
  "MAPBOX_TOKEN",
  "GOOGLE_MAPS_API_KEY",
  "GOOGLE_GEOCODING_KEY",
];

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const i = trimmed.indexOf("=");
    const key = trimmed.slice(0, i).trim();
    let value = trimmed.slice(i + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      walkFiles(full, acc);
    } else {
      acc.push(full);
    }
  }
  return acc;
}

function checkBefore() {
  const fileEnv = {
    ...loadEnvFile(path.join(root, ".env")),
    ...loadEnvFile(path.join(root, ".env.local")),
  };

  const missing = requiredPublic.filter((key) => {
    const fromProcess = String(process.env[key] || "").trim();
    const fromFile = String(fileEnv[key] || "").trim();
    return !(fromProcess || fromFile);
  });

  if (missing.length) {
    console.error(
      `정적 웹 빌드(데스크톱·모바일)에 Firebase 공개 설정이 없습니다: ${missing.join(", ")}\n` +
        `.env.local에 값을 채운 뒤 다시 실행하세요. (.env.example 참고)`,
    );
    process.exit(1);
  }

  const leaked = [];
  for (const name of neverPublicSecretNames) {
    const publicName = `NEXT_PUBLIC_${name}`;
    const fromProcess = String(process.env[publicName] || "").trim();
    const fromFile = String(fileEnv[publicName] || "").trim();
    if (fromProcess || fromFile) leaked.push(publicName);
  }

  if (leaked.length) {
    console.error(
      `서버 전용 비밀이 NEXT_PUBLIC_ 로 노출되어 있습니다: ${leaked.join(", ")}\n` +
        `지도 키는 MAPBOX_ACCESS_TOKEN / GOOGLE_MAPS_API_KEY(서버) + /api/geocode 를 권장합니다.`,
    );
    process.exit(1);
  }

  console.log("환경 변수 점검 완료(공개 Firebase·서버 비밀 NEXT_PUBLIC 없음).");
}

function checkAfterExport() {
  const outDir = path.join(root, "out");
  if (!fs.existsSync(outDir)) {
    console.error("out/ 폴더가 없습니다. 정적보내기 뒤 --after-export 를 실행하세요.");
    process.exit(1);
  }

  const files = walkFiles(outDir);
  const maps = files.filter((file) => file.endsWith(".map"));
  if (maps.length) {
    console.error(`배포물(out/)에 소스맵(.map)이 남아 있습니다 (${maps.length}개). productionBrowserSourceMaps 를 끄고 다시 빌드하세요.`);
    process.exit(1);
  }

  const fileEnv = {
    ...loadEnvFile(path.join(root, ".env")),
    ...loadEnvFile(path.join(root, ".env.local")),
  };

  const secretValues = [];
  for (const name of serverValueNames) {
    const fromProcess = String(process.env[name] || "").trim();
    const fromFile = String(fileEnv[name] || "").trim();
    const value = fromProcess || fromFile;
    if (value && value.length >= 8) secretValues.push({ name, value });
  }

  const textFiles = files.filter((file) => /\.(js|html|css|json|txt)$/i.test(file));
  const hits = [];
  for (const file of textFiles) {
    let body = "";
    try {
      body = fs.readFileSync(file, "utf8");
    } catch {
      continue;
    }
    for (const { name, value } of secretValues) {
      if (body.includes(value)) {
        hits.push(`${path.relative(root, file)} ← ${name}`);
      }
    }
  }

  if (hits.length) {
    console.error(`배포물(out/)에 서버 비밀 값이 포함되어 있습니다:\n${hits.slice(0, 20).join("\n")}`);
    process.exit(1);
  }

  console.log("배포물 점검 완료(out/ 소스맵 없음·서버 비밀 값 미포함).");
}

if (afterExport) checkAfterExport();
else checkBefore();
