// Cek koneksi Supabase Akbar Wisata.
// Pakai: node scripts/check-supabase.mjs   (atau: npm run check:supabase)
// Hanya membaca (SELECT). Tidak mengubah data apa pun.

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const envFile = resolve(root, ".env.local");

function loadEnv(file) {
  const out = {};
  let raw;
  try {
    raw = readFileSync(file, "utf8");
  } catch {
    return out;
  }
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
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

function mask(value) {
  if (!value) return "(kosong)";
  if (value.length <= 12) return "***";
  return `${value.slice(0, 12)}…${value.slice(-4)}`;
}

function diagnose(message, code, status) {
  const m = String(message ?? "").toLowerCase();
  if (
    code === "42P01" ||
    code === "PGRST205" ||
    m.includes("does not exist") ||
    m.includes("could not find the table") ||
    status === 404
  ) {
    return 'Tabel belum dibuat. Jalankan "supabase/setup_all.sql" di Supabase SQL Editor.';
  }
  if (
    code === "42501" ||
    m.includes("permission denied") ||
    status === 403
  ) {
    return 'GRANT belum dijalankan. Jalankan "supabase/migrations/0002_grants_and_policies.sql".';
  }
  if (
    m.includes("invalid api key") ||
    m.includes("invalid jwt") ||
    m.includes("no api key") ||
    status === 401
  ) {
    return "API key ditolak. Periksa NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.";
  }
  if (
    m.includes("fetch failed") ||
    m.includes("enotfound") ||
    m.includes("getaddrinfo") ||
    m.includes("network") ||
    m.includes("timeout")
  ) {
    return "Koneksi ke Supabase gagal. Periksa NEXT_PUBLIC_SUPABASE_URL dan jaringan internet.";
  }
  return "Error tidak dikenal. Lihat detail di atas.";
}

const env = loadEnv(envFile);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

console.log("=== Cek Koneksi Supabase: Akbar Wisata ===");
console.log(`File env    : ${envFile}`);
console.log(`URL         : ${url || "(tidak ada)"}`);
console.log(`Anon key    : ${mask(key)}`);
console.log("");

if (!url || !key) {
  console.error(
    "GAGAL: NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY kosong.",
  );
  console.error("Perbaiki dulu .env.local, lalu jalankan ulang script ini.");
  process.exit(1);
}

if (url.includes("your-project-ref") || key.includes("your-anon-key")) {
  console.error(
    "GAGAL: .env.local masih berisi placeholder (your-project-ref / your-anon-key).",
  );
  console.error("Isi dengan URL & key project Supabase Anda, lalu jalankan ulang.");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const checks = [
  { table: "buses", column: "name" },
  { table: "hotels", column: "name" },
  { table: "tour_packages", column: "title" },
];

let failures = 0;

for (const { table, column } of checks) {
  const { data, error } = await supabase.from(table).select(column);

  if (error) {
    failures += 1;
    console.log(`[GAGAL] ${table}`);
    console.log(`        pesan : ${error.message}`);
    console.log(
      `        kode  : ${error.code ?? "-"} | status: ${error.status ?? "-"}`,
    );
    console.log(`        saran : ${diagnose(error.message, error.code, error.status)}`);
    console.log("");
    continue;
  }

  const rows = data ?? [];
  const sample = rows
    .slice(0, 3)
    .map((row) => row[column])
    .filter(Boolean)
    .join(", ");

  console.log(`[OK]    ${table}: ${rows.length} baris${sample ? ` — contoh: ${sample}` : ""}`);
  if (rows.length === 0) {
    console.log(
      '        catatan: tabel ada tetapi kosong. Jalankan "supabase/seed.sql" untuk data contoh.',
    );
  }
  console.log("");
}

if (failures > 0) {
  console.error(`HASIL: ${failures} dari ${checks.length} pengecekan gagal.`);
  console.error("Tidak ada perubahan kode/data yang dilakukan oleh script ini.");
  process.exit(1);
}

console.log("HASIL: semua pengecekan berhasil. Koneksi Supabase siap.");
