#!/usr/bin/env node
/**
 * Pemeriksaan keamanan struktural — TIDAK membaca/mencetak isi .env.local
 * atau nilai variabel lingkungan apa pun. Hanya memeriksa keberadaan file,
 * pola konfigurasi, dan teks sumber.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const results = [];
const read = (path) =>
  existsSync(join(root, path)) ? readFileSync(join(root, path), "utf8") : "";

function check(label, ok, detail = "") {
  results.push({ label, ok, detail });
}

function walk(dir, out = []) {
  if (!existsSync(join(root, dir))) return out;
  for (const entry of readdirSync(join(root, dir))) {
    const relative = join(dir, entry);
    const full = join(root, relative);
    if (statSync(full).isDirectory()) walk(relative, out);
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) out.push(relative);
  }
  return out;
}

const nextConfig = read("next.config.ts");
const proxy = read("proxy.ts");
const pkg = JSON.parse(read("package.json") || "{}");
const ignore = read(".gitignore");
const migration = read("supabase/migrations/0023_security_hardening.sql");
const setupAll = read("supabase/setup_all.sql");
const sources = [
  ...walk("app"),
  ...walk("lib"),
  ...walk("components"),
  ...walk("scripts"),
];
// Skrip ini sendiri menyebut pola terlarang, jadi dikecualikan dari scan.
const scanned = sources.filter(
  (p) => !p.replace(/\\/g, "/").startsWith("scripts/"),
);
const sourceText = scanned.map((p) => read(p)).join("\n");

const headers = [
  "Content-Security-Policy",
  "X-Frame-Options",
  "X-Content-Type-Options",
  "Referrer-Policy",
  "Permissions-Policy",
  "Strict-Transport-Security",
];
check(
  "Header keamanan di next.config.ts",
  headers.every((h) => nextConfig.includes(h)),
  `${headers.filter((h) => nextConfig.includes(h)).length}/${headers.length}`,
);
check("Source map produksi dimatikan", nextConfig.includes("productionBrowserSourceMaps: false"));
check("Proxy melindungi rute sensitif", proxy.includes("PROTECTED_PREFIXES") && proxy.includes("redirectTo"));
check("Cookie sesi httpOnly/sameSite", proxy.includes("httpOnly: true") && proxy.includes('sameSite: "lax"'));
check("Migrasi 0023 hadir", migration.includes("security_events") && migration.includes("security_rate_limit"));
check("Migrasi 0023 ditambahkan ke setup_all.sql", setupAll.includes("0023_security_hardening.sql"));
check(
  "Modul rahasia memakai server-only",
  [
    "lib/supabase/admin.ts",
    "lib/supabase/server.ts",
    "lib/midtrans.ts",
    "lib/payment/sync.ts",
    "lib/voucher.ts",
    "lib/email.ts",
  ].every((p) => read(p).includes('import "server-only"')),
);
check("Tidak ada dangerouslySetInnerHTML", !sourceText.includes("dangerouslySetInnerHTML"));
check("Tidak instant = false", !sourceText.includes("export const instant = false"));
check(
  ".env.local tidak di-commit",
  ignore.includes(".env.local") || ignore.includes(".env*"),
);
check("Script security:check terdaftar", pkg.scripts?.["security:check"] === "node scripts/security-check.mjs");
check("Dokumentasi keamanan ada", existsSync(join(root, "docs/KEAMANAN.md")));
check(
  "Tidak ada pencetakan env/key di sumber",
  !/console\.(log|info|warn|error)\([^\n]*(process\.env|NEXT_PUBLIC_|SERVICE_ROLE|SECRET|TOKEN)/.test(
    sourceText,
  ),
);

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.label}${r.detail ? ` (${r.detail})` : ""}`);
}
console.log(
  `\nRingkasan: ${results.length - failed.length}/${results.length} pemeriksaan lulus.`,
);
if (failed.length > 0) process.exitCode = 1;
