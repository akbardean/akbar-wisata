import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const MIGRATIONS_DIR = path.join(ROOT, "supabase", "migrations");
const OUT_DIR = path.join(ROOT, "laporan", "diagram");
const OUT_FULL = path.join(OUT_DIR, "erd-akbar-wisata.drawio");
const OUT_INTI = path.join(OUT_DIR, "erd-akbar-wisata-inti.drawio");

const TODAY_ID = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
}).format(new Date());

const GROUPS = {
  user: {
    label: "Pengguna & Keamanan",
    color: "#14532D",
    tables: new Set([
      "profiles",
      "phone_otps",
      "cs_messages",
      "admin_logs",
      "security_events",
      "legal_pages",
    ]),
  },
  catalog: {
    label: "Katalog",
    color: "#1D4ED8",
    tables: new Set([
      "bus_companies",
      "buses",
      "bus_terminals",
      "bus_inventory",
      "hotels",
      "rooms",
      "room_inventory",
      "tour_packages",
      "destinations",
      "discounts",
      "reviews",
    ]),
  },
  transaction: {
    label: "Transaksi",
    color: "#C2410C",
    tables: new Set(["bookings", "payments", "booking_vouchers", "email_logs"]),
  },
};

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

function groupFor(table) {
  for (const g of Object.values(GROUPS)) if (g.tables.has(table)) return g;
  return { label: "Lainnya", color: "#4B5563" };
}

function readMigrations() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => ({ file: f, sql: fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8") }));
}

function stripComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--.*$/gm, " ");
}

function splitTopLevel(s, sep = ",") {
  const parts = [];
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inDollar = false;
  let dollarTag = "";
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const next2 = s.slice(i, i + 2);
    if (!inSingle && !inDouble && next2 === "$$") {
      inDollar = !inDollar;
      cur += next2;
      i++;
      continue;
    }
    if (!inSingle && !inDouble && !inDollar && ch === "$") {
      const m = s.slice(i).match(/^\$[A-Za-z_0-9]*\$/);
      if (m) {
        dollarTag = m[0];
        inDollar = true;
        cur += dollarTag;
        i += dollarTag.length - 1;
        continue;
      }
    }
    if (inDollar) {
      if (dollarTag && s.slice(i, i + dollarTag.length) === dollarTag) {
        cur += dollarTag;
        i += dollarTag.length - 1;
        inDollar = false;
        dollarTag = "";
      } else {
        cur += ch;
      }
      continue;
    }
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      cur += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      cur += ch;
      continue;
    }
    if (!inSingle && !inDouble) {
      if (ch === "(") depth++;
      if (ch === ")") depth--;
      if (ch === sep && depth === 0) {
        parts.push(cur.trim());
        cur = "";
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function normIdent(x) {
  return x.replace(/"/g, "").replace(/^public\./i, "").trim();
}

function parseColumnType(rest) {
  // Take tokens until a known column constraint keyword at top-level-ish.
  const kw = /\b(NOT\s+NULL|NULL|DEFAULT|PRIMARY\s+KEY|UNIQUE|REFERENCES|CHECK|COLLATE|GENERATED|CONSTRAINT)\b/i;
  const m = rest.match(kw);
  const type = (m ? rest.slice(0, m.index) : rest).trim().replace(/\s+/g, " ");
  return type || "text";
}

function ensureTable(model, name) {
  if (!model.tables[name]) {
    model.tables[name] = {
      name,
      columns: [],
      colMap: new Map(),
      pk: [],
      uniques: [],
      checks: [],
      fks: [],
    };
  }
  return model.tables[name];
}

function ensureColumn(table, name) {
  if (!table.colMap.has(name)) {
    const col = {
      name,
      type: "",
      nullable: true,
      default: null,
      isPK: false,
      isUnique: false,
      isFK: false,
      checks: [],
      notes: [],
    };
    table.colMap.set(name, col);
    table.columns.push(col);
  }
  return table.colMap.get(name);
}

function parseCreateTable(model, stmt) {
  const m = stmt.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_".]+)\s*\(([\s\S]*)\)\s*;?$/i);
  if (!m) return;
  const name = normIdent(m[1]);
  if (!name || name.includes(".")) return;
  if (["schema_migrations", "migrations"].includes(name)) return;
  const table = ensureTable(model, name);
  const items = splitTopLevel(m[2], ",");
  for (const raw of items) {
    const item = raw.trim();
    if (!item) continue;
    if (/^(CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK)\b/i.test(item)) {
      parseTableConstraint(table, item, model);
      continue;
    }
    const cm = item.match(/^"?(?<name>[a-zA-Z0-9_]+)"?\s+(?<rest>[\s\S]+)$/);
    if (!cm) continue;
    const colName = cm.groups.name;
    const rest = cm.groups.rest.trim();
    const col = ensureColumn(table, colName);
    col.type = parseColumnType(rest) || col.type;
    if (/\bNOT\s+NULL\b/i.test(rest)) col.nullable = false;
    if (/\bPRIMARY\s+KEY\b/i.test(rest)) {
      col.isPK = true;
      col.nullable = false;
      if (!table.pk.includes(colName)) table.pk.push(colName);
    }
    if (/\bUNIQUE\b/i.test(rest)) {
      col.isUnique = true;
      if (!table.uniques.find((u) => u.length === 1 && u[0] === colName)) table.uniques.push([colName]);
    }
    const defm = rest.match(/\bDEFAULT\s+([\s\S]+?)(?=\bNOT\s+NULL\b|\bNULL\b|\bPRIMARY\s+KEY\b|\bUNIQUE\b|\bREFERENCES\b|\bCHECK\b|$)/i);
    if (defm) col.default = defm[1].trim().replace(/,$/, "");
    const refm = rest.match(/\bREFERENCES\s+([a-zA-Z0-9_".]+)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+([A-Z\s]+?))?(?:\s+ON\s+UPDATE\s+([A-Z\s]+?))?(?=\b|$)/i);
    if (refm) {
      const refTable = normIdent(refm[1]);
      const refCol = normIdent(refm[2].split(",")[0]);
      col.isFK = true;
      table.fks.push({
        columns: [colName],
        refTable,
        refColumns: [refCol],
        onDelete: (refm[3] || "").trim().toUpperCase() || null,
        onUpdate: (refm[4] || "").trim().toUpperCase() || null,
        source: "inline",
      });
    }
  }
}

function parseTableConstraint(table, item, model) {
  const pk = item.match(/(?:CONSTRAINT\s+[a-zA-Z0-9_"]+\s+)?PRIMARY\s+KEY\s*\(([^)]+)\)/i);
  if (pk) {
    const cols = pk[1].split(",").map((c) => normIdent(c));
    table.pk = cols;
    for (const c of cols) {
      const col = ensureColumn(table, c);
      col.isPK = true;
      col.nullable = false;
    }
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
      refTable: normIdent(fk.groups.ref),
      refColumns: refCols,
      onDelete: (fk.groups.del || "").trim().toUpperCase() || null,
      onUpdate: (fk.groups.upd || "").trim().toUpperCase() || null,
      source: "table",
    });
    return;
  }
  const ck = item.match(/(?:CONSTRAINT\s+(?<name>[a-zA-Z0-9_"]+)\s+)?CHECK\s*\((?<expr>[\s\S]+)\)/i);
  if (ck) {
    table.checks.push({ name: ck.groups.name ? normIdent(ck.groups.name) : null, expr: ck.groups.expr.trim() });
  }
}

function parseAlterTable(model, stmt) {
  const am = stmt.match(/ALTER\s+TABLE\s+(?:ONLY\s+)?([a-zA-Z0-9_".]+)\s+([\s\S]+);?$/i);
  if (!am) return;
  const name = normIdent(am[1]);
  if (!name || name.startsWith("auth.") || name.startsWith("storage.")) return;
  const table = ensureTable(model, name);
  const actions = splitTopLevel(am[2], ",");
  for (let action of actions) {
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
        table.fks.push({
          columns: [addCol[1]],
          refTable: normIdent(refm[1]),
          refColumns: [normIdent(refm[2].split(",")[0])],
          onDelete: (refm[3] || "").trim().toUpperCase() || null,
          onUpdate: null,
          source: "alter",
        });
      }
      continue;
    }
    const addConstraint = action.match(/^ADD\s+(CONSTRAINT[\s\S]+)$/i);
    if (addConstraint) {
      parseTableConstraint(table, addConstraint[1], model);
      continue;
    }
    // ALTER COLUMN ... SET NOT NULL / DROP NOT NULL / TYPE
    const setNotNull = action.match(/^ALTER\s+COLUMN\s+"?([a-zA-Z0-9_]+)"?\s+SET\s+NOT\s+NULL$/i);
    if (setNotNull) { ensureColumn(table, setNotNull[1]).nullable = false; continue; }
    const dropNotNull = action.match(/^ALTER\s+COLUMN\s+"?([a-zA-Z0-9_]+)"?\s+DROP\s+NOT\s+NULL$/i);
    if (dropNotNull) { ensureColumn(table, dropNotNull[1]).nullable = true; continue; }
  }
}

function parseFkConstraintsLoose(model, clean) {
  // Catch FKs added inside DO $$ blocks or other constructs
  const re = /ALTER\s+TABLE\s+(?:ONLY\s+)?([a-zA-Z0-9_".]+)\s+ADD\s+(?:CONSTRAINT\s+([a-zA-Z0-9_"]+)\s+)?FOREIGN\s+KEY\s*\(([^)]+)\)\s+REFERENCES\s+([a-zA-Z0-9_".]+)\s*\(([^)]+)\)(?:\s+ON\s+DELETE\s+([A-Z\s]+?))?(?:\s+ON\s+UPDATE\s+([A-Z\s]+?))?(?=\s*;|\s*$|\s+DEFERRABLE|\s+NOT\s+VALID)/gi;
  let m;
  while ((m = re.exec(clean))) {
    const tableName = normIdent(m[1]);
    if (!tableName || tableName.includes(".")) continue;
    const table = ensureTable(model, tableName);
    const cols = m[3].split(",").map((c) => normIdent(c));
    const refCols = m[5].split(",").map((c) => normIdent(c));
    for (const c of cols) ensureColumn(table, c).isFK = true;
    table.fks.push({
      name: m[2] ? normIdent(m[2]) : null,
      columns: cols,
      refTable: normIdent(m[4]),
      refColumns: refCols,
      onDelete: (m[6] || "").trim().toUpperCase() || null,
      onUpdate: (m[7] || "").trim().toUpperCase() || null,
      source: "loose",
    });
  }
}

function parseSql(model, sql) {
  const clean = stripComments(sql);
  // split by semicolons at top level
  const stmts = splitTopLevel(clean, ";").map((s) => s.trim()).filter(Boolean);
  for (const stmt of stmts) {
    if (/^CREATE\s+TABLE\b/i.test(stmt)) parseCreateTable(model, stmt + ";");
    else if (/^ALTER\s+TABLE\b/i.test(stmt)) parseAlterTable(model, stmt + ";");
  }
  // second pass: catch FKs inside DO blocks
  parseFkConstraintsLoose(model, clean);
}

function dedupeFks(table) {
  const seen = new Set();
  table.fks = table.fks.filter((fk) => {
    const k = `${fk.columns.join(",")}|${fk.refTable}|${fk.refColumns.join(",")}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function finalizeModel(model) {
  // remove tables that were only referenced by FK in storage/auth or accidental
  for (const t of Object.values(model.tables)) {
    dedupeFks(t);
    // mark FK columns
    for (const fk of t.fks) for (const c of fk.columns) ensureColumn(t, c).isFK = true;
    // mark unique single columns
    for (const uq of t.uniques) if (uq.length === 1) ensureColumn(t, uq[0]).isUnique = true;
  }
  // Keep only public app tables (exclude if name has dot)
  for (const k of Object.keys(model.tables)) {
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


function escXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLabel(col) {
  const marks = [];
  if (col.isPK) marks.push("PK");
  if (col.isFK) marks.push("FK");
  if (col.isUnique && !col.isPK) marks.push("UQ");
  if (!col.nullable && !col.isPK) marks.push("NN");
  const mark = marks.length ? ` [${marks.join(", ")}]` : "";
  return `${col.name} : ${col.type || "?"}${mark}`;
}

function tableHeight(t) {
  return 30 + t.columns.length * 26 + 10;
}

function buildLayout(tables) {
  // Manual layout for stable, readable diagram. Coordinates are top-left.
  const pos = {
    // user/security top
    profiles: [80, 40],
    phone_otps: [80, 340],
    cs_messages: [80, 590],
    admin_logs: [80, 860],
    security_events: [80, 1080],
    legal_pages: [430, 40],

    // catalog left/mid
    bus_companies: [430, 260],
    bus_terminals: [430, 470],
    buses: [430, 760],
    bus_inventory: [430, 1120],
    hotels: [780, 260],
    rooms: [780, 560],
    room_inventory: [780, 820],
    tour_packages: [780, 1080],
    destinations: [1130, 40],
    discounts: [1130, 260],
    reviews: [1130, 590],

    // transaction center-right
    bookings: [1500, 220],
    payments: [1920, 220],
    booking_vouchers: [1920, 470],
    email_logs: [1920, 720],
  };

  // fallback grid
  let gx = 80, gy = 1400, col = 0;
  for (const t of tables) {
    if (!pos[t.name]) {
      pos[t.name] = [gx + col * 360, gy];
      col++;
      if (col > 5) { col = 0; gy += 320; }
    }
  }
  return pos;
}

function layoutInti(tables) {
  const pos = {
    profiles: [60, 60],
    bus_companies: [360, 60],
    buses: [360, 280],
    bus_terminals: [360, 620],
    hotels: [660, 60],
    rooms: [660, 360],
    tour_packages: [660, 620],
    destinations: [960, 60],
    discounts: [960, 280],
    bookings: [1260, 200],
    payments: [1600, 200],
    reviews: [1260, 620],
  };
  let gx = 60, gy = 900, col = 0;
  for (const t of tables) {
    if (!pos[t.name]) {
      pos[t.name] = [gx + col * 360, gy];
      col++;
      if (col > 4) { col = 0; gy += 300; }
    }
  }
  return pos;
}

let idCounter = 2;
function nextId(prefix = "c") { return `${prefix}${idCounter++}`; }

function makeTableCell(table, x, y, w) {
  const headerColor = groupFor(table.name).color;
  const h = tableHeight(table);
  const id = nextId("tbl_");
  const cells = [];
  cells.push(
    `<mxCell id="${id}" value="${escXml(table.name)}" style="swimlane;fontStyle=1;align=center;verticalAlign=top;childLayout=stackLayout;horizontal=1;startSize=30;horizontalStack=0;resizeParent=1;resizeParentMax=0;resizeLast=0;collapsible=0;marginBottom=0;whiteSpace=wrap;html=1;fillColor=${headerColor};fontColor=#FFFFFF;strokeColor=#1F2937;swimlaneFillColor=#FFFFFF;" vertex="1" parent="1">` +
      `<mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`
  );
  table.columns.forEach((col, i) => {
    const cid = nextId("col_");
    col._cellId = cid;
    col._tableId = id;
    const isLast = i === table.columns.length - 1;
    const styleBase = "text;strokeColor=#D1D5DB;fillColor=#FFFFFF;align=left;verticalAlign=middle;spacingLeft=8;spacingRight=8;overflow=hidden;rotatable=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;whiteSpace=wrap;html=1;fontSize=11;";
    const style = col.isPK
      ? styleBase + "fontStyle=1;"
      : col.isFK
        ? styleBase + "fontStyle=2;"
        : styleBase;
    const bottom = isLast ? "" : "";
    cells.push(
      `<mxCell id="${cid}" value="${escXml(colLabel(col))}" style="${style}${bottom}" vertex="1" parent="${id}">` +
        `<mxGeometry y="${30 + i * 26}" width="${w}" height="26" as="geometry"/></mxCell>`
    );
  });
  return { id, cells, height: h, width: w };
}

function edgeStyle() {
  return [
    "edgeStyle=entityRelationEdgeStyle",
    "html=1",
    "endArrow=ERmany",
    "startArrow=ERmandOne",
    "rounded=0",
    "orthogonalRouting=1",
    "jettySize=auto",
    "orthogonalLoop=1",
    "strokeColor=#374151",
    "fontSize=10",
    "labelBackgroundColor=#FFFFFF",
  ].join(";");
}

function edgeStyleFor(fk, nullable, unique) {
  // source = FK column (child), target = PK/ref column (parent)
  // child side: many, or one if unique FK; nullable => zero
  let start = "ERmany";
  if (unique) start = nullable ? "ERzeroToOne" : "ERmandOne";
  else start = nullable ? "ERzeroToMany" : "ERmany";
  const end = "ERmandOne"; // parent/PK side
  return [
    "edgeStyle=entityRelationEdgeStyle",
    "html=1",
    `endArrow=${end}`,
    `startArrow=${start}`,
    "rounded=0",
    "orthogonalRouting=1",
    "jettySize=auto",
    "orthogonalLoop=1",
    "strokeColor=#374151",
    "fontSize=10",
    "labelBackgroundColor=#FFFFFF",
  ].join(";");
}

function dashedEdgeStyle(nullable = true) {
  return edgeStyleFor({}, nullable, false) + ";dashed=1;dashPattern=8 8;strokeColor=#B45309;";
}

function collectEdges(tables, includeTables) {
  const byName = new Map(tables.map((t) => [t.name, t]));
  const edges = [];
  const seen = new Set();

  for (const t of tables) {
    if (!includeTables.has(t.name)) continue;
    for (const fk of t.fks) {
      if (!includeTables.has(fk.refTable)) continue;
      const key = `${t.name}.${fk.columns.join(",")}->${fk.refTable}.${fk.refColumns.join(",")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const srcCol = t.colMap.get(fk.columns[0]);
      const refTable = byName.get(fk.refTable);
      const refCol = refTable?.colMap.get(fk.refColumns[0]);
      if (!srcCol?._cellId || !refCol?._cellId) continue;
      const nullable = !!srcCol.nullable;
      const unique = fk.columns.length === 1 && !!srcCol.isUnique;
      edges.push({
        id: nextId("edge_"),
        source: srcCol._cellId,
        target: refCol._cellId,
        label: fkLabel(t.name, fk),
        style: edgeStyleFor(fk, nullable, unique),
      });
    }
  }

  // Polymorphic bookings.item_id -> buses/rooms/tour_packages (dashed)
  if (includeTables.has("bookings")) {
    const bookings = byName.get("bookings");
    const itemCol = bookings?.colMap.get("item_id");
    const targets = [
      ["buses", "id", "type = bus"],
      ["rooms", "id", "type = hotel"],
      ["tour_packages", "id", "type = tour"],
    ];
    for (const [tt, rc, label] of targets) {
      if (!includeTables.has(tt)) continue;
      const ref = byName.get(tt)?.colMap.get(rc);
      if (!itemCol?._cellId || !ref?._cellId) continue;
      edges.push({
        id: nextId("edge_poly_"),
        source: itemCol._cellId,
        target: ref._cellId,
        label,
        style: dashedEdgeStyle(false),
      });
    }
  }
  return edges;
}

function fkLabel(tableName, fk) {
  const c = fk.columns[0];
  const ref = fk.refTable;
  const map = {
    "bookings.user_id": "membuat",
    "bookings.discount_id": "memakai",
    "bookings.boarding_terminal_id": "naik di",
    "bookings.dropoff_terminal_id": "turun di",
    "bookings.confirmed_by": "dikonfirmasi oleh",
    "payments.booking_id": "dibayar untuk",
    "booking_vouchers.booking_id": "voucher untuk",
    "booking_vouchers.created_by": "dibuat oleh",
    "email_logs.booking_id": "log untuk",
    "reviews.user_id": "menulis",
    "reviews.booking_id": "mengulas",
    "rooms.hotel_id": "memiliki",
    "room_inventory.room_id": "stok untuk",
    "buses.company_id": "dimiliki oleh",
    "buses.boarding_terminal_id": "naik di",
    "buses.dropoff_terminal_id": "turun di",
    "bus_inventory.bus_id": "stok untuk",
    "cs_messages.user_id": "dikirim oleh",
    "cs_messages.replied_by": "dibalas oleh",
    "admin_logs.admin_id": "dicatat oleh",
    "phone_otps.user_id": "OTP untuk",
    "security_events.actor_id": "aktor",
  };
  return map[`${tableName}.${c}`] || `merujuk ${ref}`;
}

function legendCells(pageWidth, pageHeight) {
  const x = pageWidth - 420;
  const y = 40;
  const id = nextId("legend_");
  const items = [
    ["#14532D", "Pengguna & Keamanan"],
    ["#1D4ED8", "Katalog"],
    ["#C2410C", "Transaksi"],
    ["#4B5563", "Lainnya / Referensi"],
  ];
  const lines = [
    "Legenda",
    "PK = Primary Key, FK = Foreign Key, UQ = Unique, NN = Not Null",
    "Garis solid = FK database; garis putus-putus oranye = relasi polimorfik",
    "bookings.item_id -> buses/rooms/tour_packages sesuai bookings.type",
  ];
  let cells = [];
  cells.push(
    `<mxCell id="${id}" value="" style="rounded=1;whiteSpace=wrap;html=1;fillColor=#F9FAFB;strokeColor=#9CA3AF;" vertex="1" parent="1">` +
      `<mxGeometry x="${x}" y="${y}" width="390" height="170" as="geometry"/></mxCell>`
  );
  lines.forEach((line, i) => {
    cells.push(
      `<mxCell id="${nextId("leg_t_")}" value="${escXml(line)}" style="text;html=1;align=left;verticalAlign=middle;whiteSpace=wrap;fontSize=${i===0?13:11};fontStyle=${i===0?1:0};fontColor=#111827;" vertex="1" parent="1">` +
        `<mxGeometry x="${x + 14}" y="${y + 12 + i * 24}" width="360" height="22" as="geometry"/></mxCell>`
    );
  });
  items.forEach((it, i) => {
    const iy = y + 112 + i * 22;
    cells.push(`<mxCell id="${nextId("leg_c_")}" value="" style="rounded=0;whiteSpace=wrap;html=1;fillColor=${it[0]};strokeColor=${it[0]};" vertex="1" parent="1"><mxGeometry x="${x + 14}" y="${iy}" width="16" height="12" as="geometry"/></mxCell>`);
    cells.push(`<mxCell id="${nextId("leg_l_")}" value="${escXml(it[1])}" style="text;html=1;align=left;verticalAlign=middle;fontSize=10;fontColor=#111827;" vertex="1" parent="1"><mxGeometry x="${x + 36}" y="${iy - 4}" width="150" height="20" as="geometry"/></mxCell>`);
  });
  // adjust legend box height
  return cells;
}

function titleCell(title, subtitle, pageWidth) {
  return [
    `<mxCell id="${nextId("title_")}" value="${escXml(title)}" style="text;html=1;align=left;verticalAlign=middle;fontSize=24;fontStyle=1;fontColor=#111827;" vertex="1" parent="1"><mxGeometry x="40" y="10" width="${pageWidth - 500}" height="36" as="geometry"/></mxCell>`,
    `<mxCell id="${nextId("subtitle_")}" value="${escXml(subtitle)}" style="text;html=1;align=left;verticalAlign=middle;fontSize=12;fontColor=#4B5563;" vertex="1" parent="1"><mxGeometry x="40" y="44" width="${pageWidth - 500}" height="20" as="geometry"/></mxCell>`,
  ];
}

function buildPage(name, tables, layoutFn, pageWidth, pageHeight) {
  // reset cell ids on cols (ids are kept globally unique across pages)
  for (const t of tables) for (const c of t.columns) { c._cellId = null; c._tableId = null; }

  const pos = layoutFn(tables);
  const cells = [
    `<mxCell id="0"/>`,
    `<mxCell id="1" parent="0"/>`,
  ];
  cells.push(...titleCell(`ERD Website Akbar Wisata — ${name}`, `Tanggal pembuatan: ${TODAY_ID}`, pageWidth));
  cells.push(...legendCells(pageWidth, pageHeight));

  // place tables
  const tableIds = new Map();
  for (const t of tables) {
    const [x, y] = pos[t.name] || [80, 80];
    const w = 320;
    const tc = makeTableCell(t, x, y, w);
    tableIds.set(t.name, tc.id);
    cells.push(...tc.cells);
  }

  // edges after cells so ids exist
  const includeTables = new Set(tables.map((t) => t.name));
  const edges = collectEdges(tables, includeTables);
  for (const e of edges) {
    cells.push(
      `<mxCell id="${e.id}" value="${escXml(e.label)}" style="${escXml(e.style)}" edge="1" parent="1" source="${e.source}" target="${e.target}">` +
        `<mxGeometry relative="1" as="geometry"/></mxCell>`
    );
  }

  return { name, cells, edgesCount: edges.length, pageWidth, pageHeight };
}

function diagramXml(page) {
  return (
    `<diagram id="${escXml(page.name.replace(/\s+/g, "_"))}" name="${escXml(page.name)}">` +
    `<mxGraphModel dx="1422" dy="794" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${page.pageWidth}" pageHeight="${page.pageHeight}" math="0" shadow="0">` +
    `<root>${page.cells.join("")}</root>` +
    `</mxGraphModel></diagram>`
  );
}

function writeDrawio(filePath, pages) {
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<mxfile host="app.diagrams.net" modified="${new Date().toISOString()}" agent="generate-erd.mjs" version="24.7.17" type="device">\n` +
    pages.map(diagramXml).join("\n") +
    `\n</mxfile>\n`;
  fs.writeFileSync(filePath, xml, "utf8");
  return xml;
}


function validateXml(xml, label) {
  const issues = [];
  const diagramBlocks = [...xml.matchAll(/<diagram\b[\s\S]*?<\/diagram>/g)].map((m) => m[0]);
  const blocks = diagramBlocks.length ? diagramBlocks : [xml];
  for (let di = 0; di < blocks.length; di++) {
    const block = blocks[di];
    const dlabel = diagramBlocks.length > 1 ? `${label}#diagram${di + 1}` : label;
    const idMatches = [...block.matchAll(/\b(?:id|source|target)="([^"]+)"/g)];
    // collect ids defined by id="..."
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
  return { issues };
}

function compareWithMigrations(model, allTablesInDiagram, allEdgesInDiagram) {
  const migrationTables = Object.keys(model.tables).sort();
  const diagramTables = [...allTablesInDiagram].sort();
  const missingTables = migrationTables.filter((t) => !allTablesInDiagram.has(t));
  const extraTables = diagramTables.filter((t) => !model.tables[t]);

  const migrationFks = [];
  for (const t of Object.values(model.tables)) {
    for (const fk of t.fks) {
      // only FKs whose ref table is in public model or auth.users noted separately
      migrationFks.push({
        table: t.name,
        columns: fk.columns,
        refTable: fk.refTable,
        refColumns: fk.refColumns,
      });
    }
  }
  // edges in diagram are represented by labels/ids; we compare by reconstructing from model we drew
  return { migrationTables, diagramTables, missingTables, extraTables, migrationFks };
}

function main() {
  const { model, migrations } = buildModel();
  const allTables = Object.values(model.tables).sort((a, b) => a.name.localeCompare(b.name));
  const intiTables = allTables.filter((t) => INTI_TABLES.has(t.name));

  // Build pages
  const fullPage = buildPage("ERD Lengkap", allTables, buildLayout, 2400, 1600);
  const intiPage = buildPage("ERD Inti", intiTables, layoutInti, 2000, 1200);

  // main file has 2 pages
  const mainXml = writeDrawio(OUT_FULL, [fullPage, intiPage]);
  // inti file has 1 page
  const intiOnlyPage = buildPage("ERD Inti", intiTables, layoutInti, 2000, 1200);
  const intiXml = writeDrawio(OUT_INTI, [intiOnlyPage]);

  const vMain = validateXml(mainXml, "erd-akbar-wisata.drawio");
  const vInti = validateXml(intiXml, "erd-akbar-wisata-inti.drawio");

  const fullTableNames = new Set(allTables.map((t) => t.name));
  const cmp = compareWithMigrations(model, fullTableNames, null);

  // FK coverage: we know we drew every FK where ref table is in diagram, plus polymorphic dashed for bookings.item_id
  const fkDrawn = [];
  const fkMissing = [];
  for (const t of allTables) {
    for (const fk of t.fks) {
      if (fullTableNames.has(fk.refTable)) {
        fkDrawn.push(`${t.name}.${fk.columns.join(",")} -> ${fk.refTable}.${fk.refColumns.join(",")}`);
      } else {
        fkMissing.push(`${t.name}.${fk.columns.join(",")} -> ${fk.refTable}.${fk.refColumns.join(",")} (ref table outside public diagram)`);
      }
    }
  }

  const report = {
    migrations: migrations.map((m) => m.file),
    tableCount: allTables.length,
    tables: allTables.map((t) => ({ name: t.name, group: groupFor(t.name).label, columns: t.columns.length })),
    fkCount: fkDrawn.length,
    fkDrawn,
    fkMissing,
    polymorphic: [
      "bookings.item_id -> buses.id (type=bus, dashed)",
      "bookings.item_id -> rooms.id (type=hotel, dashed)",
      "bookings.item_id -> tour_packages.id (type=tour, dashed)",
    ],
    validation: {
      main: vMain.issues,
      inti: vInti.issues,
    },
    comparison: {
      missingTables: cmp.missingTables,
      extraTables: cmp.extraTables,
    },
  };

  fs.writeFileSync(path.join(OUT_DIR, "erd-report.json"), JSON.stringify(report, null, 2), "utf8");

  console.log("=== ERD GENERATION REPORT ===");
  console.log(`Migrations read: ${migrations.length}`);
  console.log(`Tables (public): ${allTables.length}`);
  console.log(`FKs drawn: ${fkDrawn.length}`);
  console.log(`FKs missing/ref outside diagram: ${fkMissing.length}`);
  console.log(`Output: ${OUT_FULL}`);
  console.log(`Output: ${OUT_INTI}`);
  console.log(`Validation main issues: ${vMain.issues.length}`);
  console.log(`Validation inti issues: ${vInti.issues.length}`);
  if (vMain.issues.length) console.log(vMain.issues.join("\n"));
  if (vInti.issues.length) console.log(vInti.issues.join("\n"));
  if (cmp.missingTables.length) console.log("Missing tables: " + cmp.missingTables.join(", "));
  if (cmp.extraTables.length) console.log("Extra tables: " + cmp.extraTables.join(", "));
  if (fkMissing.length) console.log("FKs outside diagram:\n" + fkMissing.join("\n"));
  console.log("Polymorphic:");
  for (const p of report.polymorphic) console.log(" - " + p);
  console.log("Tables:");
  for (const t of report.tables) console.log(` - ${t.name} (${t.group}, ${t.columns} cols)`);
}

main();
