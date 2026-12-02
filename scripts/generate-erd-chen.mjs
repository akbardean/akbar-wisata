import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.join(ROOT, "supabase", "migrations");
const OUT_DIR = path.join(ROOT, "laporan", "diagram");
const OUT_FILE = path.join(OUT_DIR, "erd-chen-akbar-wisata.drawio");
const REPORT_FILE = path.join(OUT_DIR, "erd-chen-report.json");

const TODAY_ID = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(new Date());

const INTI_TABLES = new Set([
  "profiles",
  "bus_companies",
  "buses",
  "bus_terminals",
  "hotels",
  "rooms",
  "tour_packages",
  "destinations",
  "discounts",
  "bookings",
  "payments",
  "reviews",
]);

// For Chen "Lengkap", show PK, FK, and up to these main attributes per entity.
const MAIN_ATTRS = {
  profiles: ["full_name", "phone", "role", "created_at"],
  phone_otps: ["phone", "expires_at", "attempts", "created_at"],
  bus_terminals: ["city", "name", "is_active", "is_primary"],
  buses: ["name", "class", "origin", "destination", "price", "is_active"],
  bus_companies: ["name", "slug", "rating", "is_active"],
  destinations: ["name", "slug", "is_active", "created_at"],
  hotels: ["name", "city", "rating", "is_active"],
  rooms: ["name", "price_per_night", "capacity", "stock", "is_active"],
  tour_packages: ["slug", "title", "destination", "price", "is_active"],
  discounts: ["code", "name", "type", "value", "is_active"],
  reviews: ["type", "item_id", "rating", "is_visible", "created_at"],
  bookings: ["type", "item_id", "status", "total_price", "payment_status", "created_at"],
  payments: ["order_id", "gross_amount", "transaction_status", "created_at"],
  admin_logs: ["action", "entity", "entity_id", "created_at"],
  security_events: ["event_type", "severity", "target_type", "created_at"],
  cs_messages: ["name", "email", "status", "created_at"],
  booking_vouchers: ["file_name", "voucher_code", "created_at"],
  email_logs: ["template", "to_email", "status", "created_at"],
  legal_pages: ["title", "version", "is_active", "updated_at"],
  bus_inventory: ["travel_date", "seats_total", "seats_booked", "is_open"],
  room_inventory: ["stay_date", "rooms_total", "rooms_booked", "is_open"],
  "auth.users": ["email"],
};

// Relationship verb overrides by FK key: `${table}.${col}->${refTable}.${refCol}`
const REL_LABELS = {
  "profiles.id->auth.users.id": "berasal dari",
  "bookings.user_id->profiles.id": "membuat",
  "bookings.discount_id->discounts.id": "menggunakan",
  "bookings.boarding_terminal_id->bus_terminals.id": "naik di",
  "bookings.dropoff_terminal_id->bus_terminals.id": "turun di",
  "bookings.confirmed_by->profiles.id": "dikonfirmasi oleh",
  "payments.booking_id->bookings.id": "membayar",
  "booking_vouchers.booking_id->bookings.id": "menerbitkan voucher",
  "booking_vouchers.created_by->profiles.id": "dibuat oleh",
  "email_logs.booking_id->bookings.id": "mencatat email",
  "reviews.user_id->profiles.id": "menulis",
  "reviews.booking_id->bookings.id": "menilai",
  "rooms.hotel_id->hotels.id": "memiliki",
  "room_inventory.room_id->rooms.id": "mengatur stok",
  "buses.company_id->bus_companies.id": "dioperasikan oleh",
  "buses.boarding_terminal_id->bus_terminals.id": "berangkat dari",
  "buses.dropoff_terminal_id->bus_terminals.id": "tiba di",
  "bus_inventory.bus_id->buses.id": "mengatur stok",
  "cs_messages.user_id->profiles.id": "mengirim",
  "cs_messages.replied_by->profiles.id": "dibalas oleh",
  "admin_logs.admin_id->profiles.id": "mencatat",
  "phone_otps.user_id->profiles.id": "memverifikasi",
  "security_events.actor_id->profiles.id": "dilakukan oleh",
};

// Cardinality overrides [childSide, parentSide] for specific FK
const CARD_OVERRIDES = {
  "reviews.booking_id->bookings.id": ["1", "1"], // booking_id UNIQUE
};

function readMigrations() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => ({ file: f, sql: fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8") }));
}

function stripComments(sql) {
  return sql.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--.*$/gm, " ");
}

function splitTopLevel(s, sep = ",") {
  const parts = [];
  let depth = 0, inSingle = false, inDouble = false, inDollar = false, dollarTag = "";
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const next2 = s.slice(i, i + 2);
    if (!inSingle && !inDouble && next2 === "$$") {
      inDollar = !inDollar; cur += next2; i++; continue;
    }
    if (!inSingle && !inDouble && !inDollar && ch === "$") {
      const m = s.slice(i).match(/^\$[A-Za-z_0-9]*\$/);
      if (m) { dollarTag = m[0]; inDollar = true; cur += dollarTag; i += dollarTag.length - 1; continue; }
    }
    if (inDollar) {
      if (dollarTag && s.slice(i, i + dollarTag.length) === dollarTag) {
        cur += dollarTag; i += dollarTag.length - 1; inDollar = false; dollarTag = "";
      } else cur += ch;
      continue;
    }
    if (ch === "'" && !inDouble) { inSingle = !inSingle; cur += ch; continue; }
    if (ch === '"' && !inSingle) { inDouble = !inDouble; cur += ch; continue; }
    if (!inSingle && !inDouble) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === sep && depth === 0) { parts.push(cur.trim()); cur = ""; continue; }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function normIdent(x) {
  return x.replace(/"/g, "").replace(/^public\./i, "").trim();
}
function normRef(x) {
  const v = x.replace(/"/g, "").trim();
  if (v.startsWith("public.")) return v.slice("public.".length);
  return v; // keep schema for auth.users
}

function parseColumnType(rest) {
  const kw = /\b(NOT\s+NULL|NULL|DEFAULT|PRIMARY\s+KEY|UNIQUE|REFERENCES|CHECK|COLLATE|GENERATED|CONSTRAINT)\b/i;
  const m = rest.match(kw);
  return ((m ? rest.slice(0, m.index) : rest).trim().replace(/\s+/g, " ") || "text");
}

function ensureTable(model, name) {
  if (!model.tables[name]) {
    model.tables[name] = { name, columns: [], colMap: new Map(), pk: [], uniques: [], fks: [] };
  }
  return model.tables[name];
}
function ensureColumn(table, name) {
  if (!table.colMap.has(name)) {
    const col = { name, type: "", nullable: true, default: null, isPK: false, isUnique: false, isFK: false };
    table.colMap.set(name, col);
    table.columns.push(col);
  }
  return table.colMap.get(name);
}

function parseTableConstraint(table, item) {
  const pk = item.match(/(?:CONSTRAINT\s+[a-zA-Z0-9_"]+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i);
  if (pk) {
    const cols = pk[1].split(",").map((c) => normIdent(c));
    table.pk = cols;
    for (const c of cols) { const col = ensureColumn(table, c); col.isPK = true; col.nullable = false; }
    return;
  }
  const uq = item.match(/(?:CONSTRAINT\s+[a-zA-Z0-9_"]+\s+)?UNIQUE\s*\(([^)]+)\)/i);
  if (uq) {
    const cols = uq[1].split(",").map((c) => normIdent(c));
    table.uniques.push(cols);
    if (cols.length === 1) ensureColumn(table, cols[0]).isUnique = true;
    return;
  }
  const fk = item.match(/(?:CONSTRAINT\s+(?<name>[a-zA-Z0-9_"]+)\s+)?FOREIGN\s+KEY\s*\((?<cols>[^)]+)\)\s+REFERENCES\s+(?<ref>[a-zA-Z0-9_".]+)\s*\((?<refcols>[^)]+)\)(?:\s+ON\s+DELETE\s+(?<del>[A-Z\s]+?))?(?:\s+ON\s+UPDATE\s+(?<upd>[A-Z\s]+?))?(?=\b|$)/i);
  if (fk) {
    const cols = fk.groups.cols.split(",").map((c) => normIdent(c));
    const refCols = fk.groups.refcols.split(",").map((c) => normIdent(c));
    for (const c of cols) ensureColumn(table, c).isFK = true;
    table.fks.push({
      name: fk.groups.name ? normIdent(fk.groups.name) : null,
      columns: cols,
      refTable: normRef(fk.groups.ref),
      refColumns: refCols,
      onDelete: (fk.groups.del || "").trim().toUpperCase() || null,
      onUpdate: (fk.groups.upd || "").trim().toUpperCase() || null,
    });
  }
}

function parseCreateTable(model, stmt) {
  const m = stmt.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_".]+)\s*\(([\s\S]*)\)\s*;?$/i);
  if (!m) return;
  const name = normIdent(m[1]);
  if (!name || name.includes(".")) return;
  const table = ensureTable(model, name);
  for (const raw of splitTopLevel(m[2], ",")) {
    const item = raw.trim();
    if (!item) continue;
    if (/^(CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK)\b/i.test(item)) { parseTableConstraint(table, item); continue; }
    const cm = item.match(/^"?(?<name>[a-zA-Z0-9_]+)"?\s+(?<rest>[\s\S]+)$/);
    if (!cm) continue;
    const col = ensureColumn(table, cm.groups.name);
    const rest = cm.groups.rest.trim();
    col.type = parseColumnType(rest) || col.type;
    if (/\bNOT\s+NULL\b/i.test(rest)) col.nullable = false;
    if (/\bPRIMARY\s+KEY\b/i.test(rest)) { col.isPK = true; col.nullable = false; if (!table.pk.includes(col.name)) table.pk.push(col.name); }
    if (/\bUNIQUE\b/i.test(rest)) { col.isUnique = true; if (!table.uniques.find((u) => u.length === 1 && u[0] === col.name)) table.uniques.push([col.name]); }
    const defm = rest.match(/\bDEFAULT\s+([\s\S]+?)(?=\bNOT\s+NULL\b|\bNULL\b|\bPRIMARY\s+KEY\b|\bUNIQUE\b|\bREFERENCES\b|\bCHECK\b|$)/i);
    if (defm) col.default = defm[1].trim().replace(/,$/, "");
    const refm = rest.match(/\bREFERENCES\s+([a-zA-Z0-9_".]+)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+([A-Z\s]+?))?(?:\s+ON\s+UPDATE\s+([A-Z\s]+?))?(?=\b|$)/i);
    if (refm) {
      col.isFK = true;
      table.fks.push({
        name: null,
        columns: [col.name],
        refTable: normRef(refm[1]),
        refColumns: [normIdent(refm[2].split(",")[0])],
        onDelete: (refm[3] || "").trim().toUpperCase() || null,
        onUpdate: (refm[4] || "").trim().toUpperCase() || null,
      });
    }
  }
}

function parseAlterTable(model, stmt) {
  const am = stmt.match(/ALTER\s+TABLE\s+(?:ONLY\s+)?([a-zA-Z0-9_".]+)\s+([\s\S]+);?$/i);
  if (!am) return;
  const name = normIdent(am[1]);
  if (!name || name.startsWith("auth.") || name.startsWith("storage.")) return;
  const table = ensureTable(model, name);
  for (let action of splitTopLevel(am[2], ",")) {
    action = action.trim().replace(/;$/, "");
    const addCol = action.match(/^ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?([a-zA-Z0-9_]+)"?)\s+([\s\S]+)$/i);
    if (addCol) {
      const col = ensureColumn(table, addCol[1]);
      const rest = addCol[2].trim();
      col.type = parseColumnType(rest) || col.type;
      if (/\bNOT\s+NULL\b/i.test(rest)) col.nullable = false;
      const defm = rest.match(/\bDEFAULT\s+([\s\S]+?)(?=\bNOT\s+NULL\b|\bNULL\b|\bPRIMARY\s+KEY\b|\bUNIQUE\b|\bREFERENCES\b|\bCHECK\b|$)/i);
      if (defm) col.default = defm[1].trim().replace(/,$/, "");
      const refm = rest.match(/\bREFERENCES\s+([a-zA-Z0-9_".]+)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+([A-Z\s]+?))?/i);
      if (refm) {
        col.isFK = true;
        table.fks.push({ name: null, columns: [addCol[1]], refTable: normRef(refm[1]), refColumns: [normIdent(refm[2].split(",")[0])], onDelete: (refm[3] || "").trim().toUpperCase() || null, onUpdate: null });
      }
      continue;
    }
    const addConstraint = action.match(/^ADD\s+(CONSTRAINT[\s\S]+)$/i);
    if (addConstraint) { parseTableConstraint(table, addConstraint[1]); continue; }
    const setNotNull = action.match(/^ALTER\s+COLUMN\s+"?([a-zA-Z0-9_]+)"?\s+SET\s+NOT\s+NULL$/i);
    if (setNotNull) { ensureColumn(table, setNotNull[1]).nullable = false; continue; }
    const dropNotNull = action.match(/^ALTER\s+COLUMN\s+"?([a-zA-Z0-9_]+)"?\s+DROP\s+NOT\s+NULL$/i);
    if (dropNotNull) { ensureColumn(table, dropNotNull[1]).nullable = true; continue; }
  }
}

function parseFkConstraintsLoose(model, clean) {
  const re = /ALTER\s+TABLE\s+(?:ONLY\s+)?([a-zA-Z0-9_".]+)\s+ADD\s+(?:CONSTRAINT\s+([a-zA-Z0-9_"]+)\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s+REFERENCES\s+([a-zA-Z0-9_".]+)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+([A-Z\s]+?))?(?:\s+ON\s+UPDATE\s+([A-Z\s]+?))?(?=\s*;|\s*$|\s+DEFERRABLE|\s+NOT\s+VALID)/gi;
  let m;
  while ((m = re.exec(clean))) {
    const tableName = normIdent(m[1]);
    if (!tableName || tableName.includes(".")) continue;
    const table = ensureTable(model, tableName);
    const cols = m[3].split(",").map((c) => normIdent(c));
    const refCols = m[5].split(",").map((c) => normIdent(c));
    for (const c of cols) ensureColumn(table, c).isFK = true;
    table.fks.push({ name: m[2] ? normIdent(m[2]) : null, columns: cols, refTable: normRef(m[4]), refColumns: refCols, onDelete: (m[6] || "").trim().toUpperCase() || null, onUpdate: (m[7] || "").trim().toUpperCase() || null });
  }
}

function parseSql(model, sql) {
  const clean = stripComments(sql);
  const stmts = splitTopLevel(clean, ";").map((s) => s.trim()).filter(Boolean);
  for (const stmt of stmts) {
    if (/^CREATE\s+TABLE\b/i.test(stmt)) parseCreateTable(model, stmt + ";");
    else if (/^ALTER\s+TABLE\b/i.test(stmt)) parseAlterTable(model, stmt + ";");
  }
  parseFkConstraintsLoose(model, clean);
}

function dedupeFks(table) {
  const seen = new Set();
  table.fks = table.fks.filter((fk) => {
    const k = `${fk.columns.join(",")}|${fk.refTable}|${fk.refColumns.join(",")}`;
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
}

function finalizeModel(model) {
  // Add auth.users as external entity referenced by profiles.id
  if (!model.tables["auth.users"]) {
    const t = ensureTable(model, "auth.users");
    ensureColumn(t, "id").isPK = true;
    ensureColumn(t, "id").nullable = false;
    ensureColumn(t, "id").type = "uuid";
    ensureColumn(t, "email").type = "text";
    t.pk = ["id"];
    t.external = true;
  } else {
    model.tables["auth.users"].external = true;
  }
  for (const t of Object.values(model.tables)) {
    dedupeFks(t);
    for (const fk of t.fks) for (const c of fk.columns) ensureColumn(t, c).isFK = true;
    for (const uq of t.uniques) if (uq.length === 1) ensureColumn(t, uq[0]).isUnique = true;
  }
  // Keep only public tables and auth.users
  for (const k of Object.keys(model.tables)) {
    if (k === "auth.users") continue;
    if (k.includes(".") || k.startsWith("pg_")) delete model.tables[k];
  }
  return model;
}

function buildModel() {
  const model = { tables: {} };
  const migrations = readMigrations();
  for (const mig of migrations) parseSql(model, mig.sql);
  finalizeModel(model);
  return { model, migrations };
}

// ---------- XML / layout helpers ----------
function escXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

let idCounter = 2;
function nextId(prefix = "id") { return `${prefix}_${idCounter++}`; }
function resetIds() { idCounter = 2; }

function attrLabel(col) { return col.name; }

function pickAttributes(table, mode) {
  const cols = table.columns;
  if (mode === "inti") {
    // show all columns for inti? can be dense, but inti has fewer entities; keep reasonable
    // show PK/FK + key attrs, max ~8
    const main = MAIN_ATTRS[table.name] || [];
    const picked = new Set();
    for (const c of cols) if (c.isPK || c.isFK) picked.add(c.name);
    for (const n of main) if (table.colMap.has(n)) picked.add(n);
    // if still very few, add up to 6 non-json/non-long
    for (const c of cols) {
      if (picked.size >= 8) break;
      if (picked.has(c.name)) continue;
      if (/jsonb|text\[\]|ARRAY/i.test(c.type) && !c.isPK && !c.isFK) continue;
      picked.add(c.name);
    }
    return cols.filter((c) => picked.has(c.name));
  }
  // lengkap: PK, FK, 4-6 main
  const main = MAIN_ATTRS[table.name] || [];
  const picked = new Set();
  for (const c of cols) if (c.isPK || c.isFK) picked.add(c.name);
  for (const n of main) {
    if (picked.size >= (cols.filter(x=>x.isPK||x.isFK).length + 6)) break;
    if (table.colMap.has(n)) picked.add(n);
  }
  return cols.filter((c) => picked.has(c.name));
}

function entityWidth(name) { return Math.max(140, name.length * 11 + 24); }
const ENTITY_H = 46;
const ATTR_W = 120;
const ATTR_H = 34;
const REL_W = 120;
const REL_H = 58;

function ellipseStyle(col) {
  let fontStyle = 0;
  if (col.isPK) fontStyle = 4; // underline
  else if (col.isFK) fontStyle = 2; // italic
  return [
    "ellipse",
    "whiteSpace=wrap",
    "html=1",
    "fillColor=#FFFFFF",
    "strokeColor=#14532D",
    "fontColor=#111827",
    "fontSize=10",
    `fontStyle=${fontStyle}`,
    "align=center",
    "verticalAlign=middle",
  ].join(";");
}

function entityStyle(external = false) {
  return [
    "rounded=0",
    "whiteSpace=wrap",
    "html=1",
    "fillColor=#FFFFFF",
    "strokeColor=#14532D",
    "strokeWidth=2",
    "fontColor=#111827",
    "fontSize=12",
    "fontStyle=1",
    external ? "dashed=1" : "dashed=0",
  ].join(";");
}

function relStyle() {
  return [
    "rhombus",
    "whiteSpace=wrap",
    "html=1",
    "fillColor=#DCFCE7",
    "strokeColor=#14532D",
    "fontColor=#111827",
    "fontSize=10",
    "fontStyle=1",
  ].join(";");
}

function lineStyle() {
  return [
    "endArrow=none",
    "html=1",
    "strokeColor=#374151",
    "strokeWidth=1",
    "rounded=0",
  ].join(";");
}

function cardStyle() {
  return [
    "text",
    "html=1",
    "align=center",
    "verticalAlign=middle",
    "resizable=0",
    "points=[]",
    "autosize=1",
    "strokeColor=none",
    "fillColor=none",
    "fontColor=#111827",
    "fontSize=12",
    "fontStyle=1",
  ].join(";");
}

function makeCell({ id, value = "", style, vertex = true, edge = false, parent = "1", x = 0, y = 0, w = 120, h = 40, source, target }) {
  const attrs = [`id="${escXml(id)}"`, `value="${escXml(value)}"`, `style="${escXml(style)}"`, `parent="${escXml(parent)}"`];
  if (vertex) attrs.push('vertex="1"');
  if (edge) attrs.push('edge="1"');
  if (source) attrs.push(`source="${escXml(source)}"`);
  if (target) attrs.push(`target="${escXml(target)}"`);
  const geomAttrs = edge
    ? `relative="1" as="geometry"`
    : `x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"`;
  return `<mxCell ${attrs.join(" ")}><mxGeometry ${geomAttrs}/></mxCell>`;
}

function makeEdgeLabel(text, x, y) {
  // standalone text cell positioned near edge
  return makeCell({ id: nextId("card"), value: text, style: cardStyle(), x, y, w: 30, h: 20 });
}

// ---------- Layout ----------
function buildPositions(tableNames, mode) {
  // Manual-ish grid positions (center of entity). Tuned for readability.
  const pos = {};
  const isInti = mode === "inti";
  if (isInti) {
    const map = {
      "auth.users": [180, 120],
      profiles: [180, 360],
      bus_companies: [520, 120],
      bus_terminals: [520, 360],
      buses: [520, 620],
      hotels: [860, 120],
      rooms: [860, 360],
      tour_packages: [860, 620],
      destinations: [1200, 120],
      discounts: [1200, 360],
      bookings: [1200, 700],
      payments: [1540, 560],
      reviews: [1540, 820],
    };
    for (const [k, v] of Object.entries(map)) if (tableNames.includes(k)) pos[k] = v;
  } else {
    const map = {
      "auth.users": [170, 120],
      profiles: [170, 360],
      phone_otps: [170, 620],
      cs_messages: [170, 880],
      admin_logs: [170, 1140],
      security_events: [170, 1400],

      bus_companies: [520, 120],
      bus_terminals: [520, 360],
      buses: [520, 620],
      bus_inventory: [520, 900],

      hotels: [870, 120],
      rooms: [870, 360],
      room_inventory: [870, 620],
      tour_packages: [870, 900],
      destinations: [870, 1160],

      discounts: [1220, 120],
      reviews: [1220, 360],
      bookings: [1220, 700],
      payments: [1220, 1020],
      booking_vouchers: [1220, 1260],
      email_logs: [1220, 1500],

      legal_pages: [1570, 120],
    };
    for (const [k, v] of Object.entries(map)) if (tableNames.includes(k)) pos[k] = v;
  }
  // fallback grid
  let gx = 160, gy = isInti ? 1000 : 1700, col = 0;
  for (const n of tableNames) {
    if (!pos[n]) {
      pos[n] = [gx + col * 360, gy];
      col++; if (col > 5) { col = 0; gy += 280; }
    }
  }
  return pos;
}

function attrPositions(cx, cy, count) {
  // spread ellipses around entity in a ring
  const pts = [];
  const rx = 170;
  const ry = 110;
  for (let i = 0; i < count; i++) {
    const angle = (-Math.PI / 2) + (i * 2 * Math.PI / count);
    const x = cx + rx * Math.cos(angle) - ATTR_W / 2;
    const y = cy + ry * Math.sin(angle) - ATTR_H / 2;
    pts.push([x, y]);
  }
  return pts;
}

// ---------- Build page ----------
function buildChenPage(model, tableNames, mode) {
  resetIds();
  const cells = [`<mxCell id="0"/>`, `<mxCell id="1" parent="0"/>`];
  const pageWidth = mode === "inti" ? 2200 : 3200;
  const pageHeight = mode === "inti" ? 1400 : 2100;
  const pageName = mode === "inti" ? "ERD Chen Inti" : "ERD Chen Lengkap";

  // Title
  cells.push(makeCell({ id: nextId("title"), value: "ERD Website Akbar Wisata (Notasi Chen)", style: "text;html=1;align=left;verticalAlign=middle;fontSize=24;fontStyle=1;fontColor=#111827;strokeColor=none;fillColor=none;", x: 30, y: 15, w: 900, h: 36 }));
  cells.push(makeCell({ id: nextId("subtitle"), value: `${pageName} — dibuat ${TODAY_ID} dari supabase/migrations`, style: "text;html=1;align=left;verticalAlign=middle;fontSize=12;fontColor=#4B5563;strokeColor=none;fillColor=none;", x: 30, y: 48, w: 900, h: 20 }));

  // Legend
  const lx = pageWidth - 360, ly = 20;
  cells.push(makeCell({ id: nextId("leg"), value: "", style: "rounded=1;whiteSpace=wrap;html=1;fillColor=#F9FAFB;strokeColor=#9CA3AF;", x: lx, y: ly, w: 330, h: 170 }));
  cells.push(makeCell({ id: nextId("legt"), value: "Legenda Notasi Chen", style: "text;html=1;align=left;fontSize=13;fontStyle=1;fontColor=#111827;strokeColor=none;fillColor=none;", x: lx + 12, y: ly + 8, w: 200, h: 22 }));
  cells.push(makeCell({ id: nextId("legs1"), value: "", style: entityStyle(false), x: lx + 14, y: ly + 38, w: 70, h: 26 }));
  cells.push(makeCell({ id: nextId("legst1"), value: "Entitas", style: "text;html=1;align=left;fontSize=10;strokeColor=none;fillColor=none;", x: lx + 92, y: ly + 40, w: 80, h: 20 }));
  cells.push(makeCell({ id: nextId("legs2"), value: "atribut", style: ellipseStyle({ isPK: false, isFK: false }), x: lx + 14, y: ly + 70, w: 70, h: 28 }));
  cells.push(makeCell({ id: nextId("legst2"), value: "Atribut", style: "text;html=1;align=left;fontSize=10;strokeColor=none;fillColor=none;", x: lx + 92, y: ly + 74, w: 80, h: 20 }));
  cells.push(makeCell({ id: nextId("legs3"), value: "id", style: ellipseStyle({ isPK: true, isFK: false }), x: lx + 14, y: ly + 102, w: 70, h: 28 }));
  cells.push(makeCell({ id: nextId("legst3"), value: "Atribut kunci (PK, garis bawah)", style: "text;html=1;align=left;fontSize=10;strokeColor=none;fillColor=none;", x: lx + 92, y: ly + 106, w: 210, h: 20 }));
  cells.push(makeCell({ id: nextId("legs4"), value: "relasi", style: relStyle(), x: lx + 14, y: ly + 134, w: 70, h: 34 }));
  cells.push(makeCell({ id: nextId("legst4"), value: "Relasi + kardinalitas 1/M/N", style: "text;html=1;align=left;fontSize=10;strokeColor=none;fillColor=none;", x: lx + 92, y: ly + 140, w: 210, h: 20 }));

  const positions = buildPositions(tableNames, mode);
  const entityIds = new Map(); // tableName -> {id,cx,cy,w,h}

  // Draw entities and attributes
  for (const tname of tableNames) {
    const table = model.tables[tname];
    if (!table) continue;
    const [cx, cy] = positions[tname] || [200, 200];
    const w = entityWidth(tname);
    const h = ENTITY_H;
    const ex = cx - w / 2;
    const ey = cy - h / 2;
    const eid = nextId("ent");
    entityIds.set(tname, { id: eid, cx, cy, w, h, ex, ey });
    cells.push(makeCell({ id: eid, value: tname, style: entityStyle(!!table.external), x: ex, y: ey, w, h }));

    const attrs = pickAttributes(table, mode);
    const pts = attrPositions(cx, cy, attrs.length);
    attrs.forEach((col, i) => {
      const [ax, ay] = pts[i];
      const aid = nextId("attr");
      cells.push(makeCell({ id: aid, value: attrLabel(col), style: ellipseStyle(col), x: ax, y: ay, w: ATTR_W, h: ATTR_H }));
      // straight line from entity edge to attribute edge
      const lid = nextId("aline");
      cells.push(makeCell({ id: lid, value: "", style: lineStyle(), edge: true, vertex: false, source: eid, target: aid }));
    });
  }

  // Relationships from FKs
  const rels = [];
  const seenRel = new Set();
  for (const tname of tableNames) {
    const table = model.tables[tname];
    if (!table) continue;
    for (const fk of table.fks) {
      if (!tableNames.includes(fk.refTable)) continue; // ref table must be on page
      if (!tableNames.includes(tname)) continue;
      const key = `${tname}.${fk.columns.join(",")}->${fk.refTable}.${fk.refColumns.join(",")}`;
      if (seenRel.has(key)) continue;
      seenRel.add(key);
      const label = REL_LABELS[key] || "berhubungan dengan";
      const childCol = table.colMap.get(fk.columns[0]);
      const nullable = !!childCol?.nullable;
      const uniqueChild = fk.columns.length === 1 && !!childCol?.isUnique;
      const override = CARD_OVERRIDES[key];
      let childCard = uniqueChild ? "1" : "M";
      let parentCard = "1";
      if (override) { childCard = override[0]; parentCard = override[1]; }
      // nullable child stays M/1 but semantically optional; Chen commonly shows 1,M,N - we keep M
      rels.push({ key, child: tname, parent: fk.refTable, label, childCard, parentCard, nullable });
    }
  }

  // Polymorphic bookings.item_id
  if (tableNames.includes("bookings")) {
    const polyTargets = [
      ["buses", "dipesan (bus)"],
      ["rooms", "dipesan (hotel)"],
      ["tour_packages", "dipesan (tour)"],
    ];
    for (const [ref, label] of polyTargets) {
      if (!tableNames.includes(ref)) continue;
      const key = `bookings.item_id->${ref}.id::poly::${label}`;
      if (seenRel.has(key)) continue;
      seenRel.add(key);
      rels.push({ key, child: "bookings", parent: ref, label, childCard: "M", parentCard: "1", nullable: false, polymorphic: true });
    }
  }

  // Place relationship diamonds and edges
  const relCells = [];
  const relReport = [];
  for (const rel of rels) {
    const childE = entityIds.get(rel.child);
    const parentE = entityIds.get(rel.parent);
    if (!childE || !parentE) continue;
    // position diamond at midpoint, with small offset to avoid overlap
    const mx = (childE.cx + parentE.cx) / 2;
    const my = (childE.cy + parentE.cy) / 2;
    // deterministic offset based on hash
    let hash = 0; for (const ch of rel.key) hash = ((hash * 31) + ch.charCodeAt(0)) | 0;
    const offX = ((hash % 5) - 2) * 18;
    const offY = (((hash >> 3) % 5) - 2) * 14;
    const rx = mx + offX - REL_W / 2;
    const ry = my + offY - REL_H / 2;
    const rid = nextId("rel");
    cells.push(makeCell({ id: rid, value: rel.label, style: relStyle() + (rel.polymorphic ? ";dashed=1;dashPattern=6 4;" : ""), x: rx, y: ry, w: REL_W, h: REL_H }));

    // edges from diamond to child and parent
    const e1 = nextId("rline");
    const e2 = nextId("rline");
    const lineSt = lineStyle() + (rel.polymorphic ? ";dashed=1;dashPattern=6 4;strokeColor=#B45309;" : "");
    cells.push(makeCell({ id: e1, value: "", style: lineSt, edge: true, vertex: false, source: rid, target: childE.id }));
    cells.push(makeCell({ id: e2, value: "", style: lineSt, edge: true, vertex: false, source: rid, target: parentE.id }));

    // cardinality labels near entities
    const c1x = childE.cx + (rx + REL_W / 2 - childE.cx) * 0.22 - 10;
    const c1y = childE.cy + (ry + REL_H / 2 - childE.cy) * 0.22 - 10;
    const c2x = parentE.cx + (rx + REL_W / 2 - parentE.cx) * 0.22 - 10;
    const c2y = parentE.cy + (ry + REL_H / 2 - parentE.cy) * 0.22 - 10;
    cells.push(makeEdgeLabel(rel.childCard, c1x, c1y));
    cells.push(makeEdgeLabel(rel.parentCard, c2x, c2y));

    relReport.push({ label: rel.label, child: rel.child, childCard: rel.childCard, parent: rel.parent, parentCard: rel.parentCard, polymorphic: !!rel.polymorphic, key: rel.key });
  }

  return { pageName, pageWidth, pageHeight, cells, relReport };
}



function diagramXml(page) {
  return (
    `<diagram id="${escXml(page.pageName.replace(/\s+/g, "_"))}" name="${escXml(page.pageName)}">` +
    `<mxGraphModel dx="1422" dy="794" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${page.pageWidth}" pageHeight="${page.pageHeight}" math="0" shadow="0">` +
    `<root>${page.cells.join("")}</root>` +
    `</mxGraphModel></diagram>`
  );
}

function writeDrawio(filePath, pages) {
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="generate-erd-chen.mjs" version="24.7.17" type="device">\n` +
    pages.map(diagramXml).join("\n") +
    `\n</mxfile>\n`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, xml, "utf8");
  return xml;
}

function validateXml(xml, label) {
  const issues = [];
  const diagramBlocks = [...xml.matchAll(/<diagram\b[\s\S]*?<\/diagram>/g)].map((m) => m[0]);
  const blocks = diagramBlocks.length ? diagramBlocks : [xml];
  for (let di = 0; di < blocks.length; di++) {
    const block = blocks[di];
    const dlabel = diagramBlocks.length > 1 ? `${label}#${di + 1}` : label;
    const ids = new Set([...block.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    const seen = new Set();
    for (const m of block.matchAll(/\sid="([^"]+)"/g)) {
      if (seen.has(m[1])) issues.push(`[${dlabel}] Duplicate id: ${m[1]}`);
      seen.add(m[1]);
    }
    const edgeMatches = [...block.matchAll(/<mxCell\b[^>]*\bedge="1"[^>]*>/g)].map((m) => m[0]);
    for (const e of edgeMatches) {
      const s = e.match(/\bsource="([^"]+)"/)?.[1];
      const t = e.match(/\btarget="([^"]+)"/)?.[1];
      if (!s || !t) issues.push(`[${dlabel}] Edge missing source/target: ${e.slice(0, 120)}`);
      else {
        if (!ids.has(s)) issues.push(`[${dlabel}] Edge source not found: ${s}`);
        if (!ids.has(t)) issues.push(`[${dlabel}] Edge target not found: ${t}`);
      }
    }
    const opens = (block.match(/<mxCell\b/g) || []).length;
    const closes = (block.match(/<\/mxCell>/g) || []).length;
    const selfCloses = (block.match(/<mxCell\b[^>]*\/>/g) || []).length;
    if (opens - selfCloses !== closes) issues.push(`[${dlabel}] mxCell tag balance suspect: opens=${opens} closes=${closes} self=${selfCloses}`);
  }
  if (!xml.includes("<mxfile") || !xml.includes("</mxfile>")) issues.push(`[${label}] Missing mxfile root`);
  // basic XML well-formedness check: no unescaped < inside attribute values is hard; just check for & not followed by valid entity roughly
  const badAmp = xml.match(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g);
  if (badAmp) issues.push(`[${label}] Unescaped ampersand count: ${badAmp.length}`);
  return { issues };
}

function getPublicTables(model) {
  return Object.values(model.tables)
    .filter((t) => !t.external && !t.name.includes("."))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function main() {
  const { model, migrations } = buildModel();
  const publicTables = getPublicTables(model);
  const publicNames = new Set(publicTables.map((t) => t.name));

  // Inti: specified list + auth.users as source of profiles
  const intiNames = [...INTI_TABLES].filter((n) => publicNames.has(n));
  if (publicNames.has("profiles")) intiNames.unshift("auth.users");
  // Lengkap: all public + auth.users
  const lengkapNames = ["auth.users", ...publicTables.map((t) => t.name)];

  const intiPage = buildChenPage(model, intiNames, "inti");
  const lengkapPage = buildChenPage(model, lengkapNames, "lengkap");

  const xml = writeDrawio(OUT_FILE, [intiPage, lengkapPage]);
  const validation = validateXml(xml, "erd-chen-akbar-wisata.drawio");

  // FK comparison
  const allFks = [];
  for (const t of publicTables) {
    for (const fk of t.fks) {
      allFks.push({
        table: t.name,
        columns: fk.columns,
        refTable: fk.refTable,
        refColumns: fk.refColumns,
        onDelete: fk.onDelete,
        key: `${t.name}.${fk.columns.join(",")}->${fk.refTable}.${fk.refColumns.join(",")}`,
      });
    }
  }
  // FK drawn in lengkap = rels in lengkapReport except polymorphic
  const drawnFkKeys = new Set(lengkapPage.relReport.filter((r) => !r.polymorphic).map((r) => r.key));
  const missingFks = allFks.filter((fk) => !drawnFkKeys.has(fk.key));
  const extraDrawn = [...drawnFkKeys].filter((k) => !allFks.find((fk) => fk.key === k));

  const report = {
    generatedAt: new Date().toISOString(),
    migrations: migrations.map((m) => m.file),
    publicTableCount: publicTables.length,
    tables: publicTables.map((t) => ({ name: t.name, columns: t.columns.length, pk: t.pk, fks: t.fks.map((fk) => ({ columns: fk.columns, refTable: fk.refTable, refColumns: fk.refColumns })) })),
    fkCount: allFks.length,
    fks: allFks,
    drawnRelationCount: lengkapPage.relReport.length,
    drawnRelations: lengkapPage.relReport,
    polymorphic: lengkapPage.relReport.filter((r) => r.polymorphic),
    missingFks,
    extraDrawn,
    validation: validation.issues,
  };
  fs.writeFileSync(REPORT_FILE, JSON.stringify(report, null, 2), "utf8");

  console.log("=== ERD CHEN GENERATION REPORT ===");
  console.log(`Migrations read: ${migrations.length}`);
  console.log(`Public tables: ${publicTables.length}`);
  console.log(`FKs in migrations: ${allFks.length}`);
  console.log(`Relations drawn (Lengkap): ${lengkapPage.relReport.length}`);
  console.log(`Polymorphic relations: ${report.polymorphic.length}`);
  console.log(`Validation issues: ${validation.issues.length}`);
  console.log(`Missing FKs in drawing: ${missingFks.length}`);
  console.log(`Output: ${OUT_FILE}`);
  console.log(`Report: ${REPORT_FILE}`);
  if (validation.issues.length) console.log(validation.issues.join("\n"));
  if (missingFks.length) console.log("Missing FKs:\n" + missingFks.map((f) => f.key).join("\n"));
  if (extraDrawn.length) console.log("Extra drawn:\n" + extraDrawn.join("\n"));
  console.log("Tables:");
  for (const t of publicTables) console.log(` - ${t.name} (${t.columns.length} cols, PK: ${t.pk.join(",") || "-"})`);
  console.log("Relations:");
  for (const r of lengkapPage.relReport) console.log(` - ${r.child} ${r.childCard} -- ${r.label} -- ${r.parentCard} ${r.parent}${r.polymorphic ? " [polymorphic]" : ""}`);
}

main();
