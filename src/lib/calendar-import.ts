/**
 * Pengurai impor kalender pendidikan untuk /admin/kalender.
 * Murni (tanpa DOM/Supabase) agar mudah diuji.
 *
 * Format: .ics (iCalendar ekspor Google Calendar), .csv, .json.
 * Zona waktu: Asia/Jakarta (UTC+7, tanpa DST) — waktu UTC (akhiran Z)
 * dikonversi ke Jakarta; waktu lokal tanpa zona dianggap sudah Jakarta.
 */

export type CalendarSource = "ics" | "csv" | "json" | "pdf" | "xlsx";

export interface ImportedEvent {
  uid?: string;
  title: string;
  date: string; // YYYY-MM-DD (Asia/Jakarta)
  endDate?: string; // YYYY-MM-DD, hari terakhir inklusif
  description?: string;
  category: string;
  source: CalendarSource;
}

export interface ParseResult {
  events: ImportedEvent[];
  errors: string[];
}

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;
const DEFAULT_CATEGORY = "Akademik";

const pad = (n: number): string => String(n).padStart(2, "0");
const isoDate = (y: number, m: number, d: number): string => `${y}-${pad(m)}-${pad(d)}`;

/** Tanggal kalender Asia/Jakarta dari instan UTC. */
function jakartaDateFromUtc(y: number, m: number, d: number, hh = 0, mm = 0, ss = 0): string {
  const j = new Date(Date.UTC(y, m - 1, d, hh, mm, ss) + JAKARTA_OFFSET_MS);
  return isoDate(j.getUTCFullYear(), j.getUTCMonth() + 1, j.getUTCDate());
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return isoDate(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/** Normalisasi tanggal dari berbagai bentuk: YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, ISO datetime. */
export function normalizeDateInput(raw: string): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return isoDate(Number(m[3]), Number(m[2]), Number(m[1]));
  const t = Date.parse(s);
  if (!Number.isNaN(t)) {
    const j = new Date(t + JAKARTA_OFFSET_MS);
    return isoDate(j.getUTCFullYear(), j.getUTCMonth() + 1, j.getUTCDate());
  }
  return "";
}

/* ------------------------------------ ICS ----------------------------------- */

function unfoldIcs(text: string): string[] {
  const raw = text.replace(/\r\n?/g, "\n").split("\n");
  const lines: string[] = [];
  for (const line of raw) {
    if (/^[ \t]/.test(line) && lines.length) lines[lines.length - 1] += line.slice(1);
    else lines.push(line);
  }
  return lines;
}

function unescapeIcs(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

/** "DTSTART;TZID=Asia/Jakarta:20260701T080000" -> { name, params, value } */
function splitIcsProperty(line: string): { name: string; params: Record<string, string>; value: string } | null {
  const idx = line.indexOf(":");
  if (idx < 0) return null;
  const left = line.slice(0, idx);
  const value = line.slice(idx + 1);
  const [name, ...paramParts] = left.split(";");
  const params: Record<string, string> = {};
  for (const p of paramParts) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1);
  }
  return { name: name.toUpperCase(), params, value };
}

/** Nilai ICS DATE/DATE-TIME -> { date, isAllDay } dalam kalender Jakarta. */
export function parseIcsDate(value: string, params: Record<string, string> = {}): { date: string; isAllDay: boolean } | null {
  const v = value.trim();
  const isDateValue = params.VALUE === "DATE" || /^\d{8}$/.test(v);
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const [hh, mm] = [Number(m[4] ?? 0), Number(m[5] ?? 0)];
  const isUtc = m[7] === "Z";
  const date = isDateValue
    ? isoDate(y, mo, d)
    : isUtc
      ? jakartaDateFromUtc(y, mo, d, hh, mm)
      : isoDate(y, mo, d); // TZID eksplisit (mis. Asia/Jakarta) atau naif: sudah waktu lokal
  return { date, isAllDay: isDateValue };
}

/** Urai teks .ics menjadi agenda. VEVENT tanpa SUMMARY dilewati dengan galat jelas. */
export function parseIcs(text: string): ParseResult {
  const events: ImportedEvent[] = [];
  const errors: string[] = [];
  let cur: Partial<{ uid: string; summary: string; description: string; categories: string; start: { date: string; isAllDay: boolean }; end: { date: string; isAllDay: boolean } }> | null = null;

  for (const line of unfoldIcs(text)) {
    const upper = line.trim().toUpperCase();
    if (upper === "BEGIN:VEVENT") { cur = {}; continue; }
    if (upper === "END:VEVENT") {
      if (cur) {
        if (!cur.summary) errors.push("Satu VEVENT tanpa SUMMARY dilewati.");
        else if (!cur.start) errors.push(`“${cur.summary}” dilewati: DTSTART tidak terbaca.`);
        else {
          let endDate: string | undefined;
          if (cur.end) {
            // DTEND untuk agenda sepanjang hari bersifat eksklusif -> hari terakhir = -1 hari.
            endDate = cur.start.isAllDay && cur.end.isAllDay && cur.end.date > cur.start.date
              ? addDays(cur.end.date, -1)
              : cur.end.date;
            if (endDate === cur.start.date) endDate = undefined;
          }
          events.push({
            uid: cur.uid,
            title: cur.summary,
            date: cur.start.date,
            endDate,
            description: cur.description,
            category: cur.categories || DEFAULT_CATEGORY,
            source: "ics",
          });
        }
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    const prop = splitIcsProperty(line);
    if (!prop) continue;
    switch (prop.name) {
      case "UID": cur.uid = prop.value.trim(); break;
      case "SUMMARY": cur.summary = unescapeIcs(prop.value); break;
      case "DESCRIPTION": cur.description = unescapeIcs(prop.value) || undefined; break;
      case "CATEGORIES": cur.categories = unescapeIcs(prop.value).split(",")[0]?.trim() || ""; break;
      case "DTSTART": cur.start = parseIcsDate(prop.value, prop.params) ?? undefined; break;
      case "DTEND": cur.end = parseIcsDate(prop.value, prop.params) ?? undefined; break;
      default: break;
    }
  }

  if (!events.length && !errors.length) errors.push("Tidak ada VEVENT yang terbaca. Pastikan berkas .ics hasil ekspor kalender.");
  return { events, errors };
}

/* ------------------------------------ CSV ----------------------------------- */

function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

const HEADER_ALIASES: Record<string, string[]> = {
  title: ["title", "judul", "summary", "nama", "kegiatan", "event"],
  date: ["date", "tanggal", "mulai", "start", "dtstart", "tanggal_mulai"],
  endDate: ["end", "enddate", "end_date", "tanggal_selesai", "selesai", "dtend", "akhir"],
  description: ["description", "deskripsi", "keterangan", "catatan", "notes"],
  category: ["category", "kategori", "jenis", "type"],
  uid: ["uid", "id"],
};

function headerKey(raw: string): string {
  const h = raw.toLowerCase().trim().replace(/[\s-]+/g, "_");
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.includes(h)) return key;
  }
  return h;
}

/* ------------------------------------ JSON ---------------------------------- */

function rowToEvent(row: Record<string, unknown>, source: CalendarSource, index: number, errors: string[]): ImportedEvent | null {
  const byKey = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) byKey.set(headerKey(k), v);
  const title = String(byKey.get("title") ?? "").trim();
  const date = normalizeDateInput(String(byKey.get("date") ?? ""));
  const endRaw = byKey.get("endDate") ?? byKey.get("enddate");
  const endDate = endRaw ? normalizeDateInput(String(endRaw)) : "";
  if (!title) { errors.push(`Baris ${index + 1} dilewati: judul kosong.`); return null; }
  if (!date) { errors.push(`“${title}” dilewati: tanggal tidak terbaca.`); return null; }
  return {
    uid: byKey.get("uid") ? String(byKey.get("uid")).trim() : undefined,
    title,
    date,
    endDate: endDate && endDate !== date ? endDate : undefined,
    description: byKey.get("description") ? String(byKey.get("description")).trim() || undefined : undefined,
    category: String(byKey.get("category") ?? "").trim() || DEFAULT_CATEGORY,
    source,
  };
}

export function parseCsv(text: string): ParseResult {
  const errors: string[] = [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim());
  if (lines.length < 2) return { events: [], errors: ["CSV minimal harus punya baris header dan satu baris data."] };
  const delimiter = (lines[0].match(/;/g) ?? []).length > (lines[0].match(/,/g) ?? []).length ? ";" : ",";
  const headers = splitCsvLine(lines[0], delimiter).map(headerKey);
  const events: ImportedEvent[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i], delimiter);
    const row: Record<string, unknown> = {};
    headers.forEach((h, idx) => { row[h] = cells[idx]; });
    const ev = rowToEvent(row, "csv", i - 1, errors);
    if (ev) events.push(ev);
  }
  return { events, errors };
}

export function parseJson(text: string): ParseResult {
  const errors: string[] = [];
  let data: unknown;
  try { data = JSON.parse(text); }
  catch { return { events: [], errors: ["JSON tidak valid. Periksa tanda kurung/koma."] }; }
  const rows = Array.isArray(data) ? data
    : Array.isArray((data as { events?: unknown })?.events) ? (data as { events: unknown[] }).events
      : Array.isArray((data as { items?: unknown })?.items) ? (data as { items: unknown[] }).items
        : null;
  if (!rows) return { events: [], errors: ["JSON harus berupa larik agenda atau objek { events: [...] }."] };
  const events: ImportedEvent[] = [];
  rows.forEach((r, i) => {
    if (r && typeof r === "object") {
      const ev = rowToEvent(r as Record<string, unknown>, "json", i, errors);
      if (ev) events.push(ev);
    } else errors.push(`Baris ${i + 1} bukan objek dan dilewati.`);
  });
  return { events, errors };
}

/* ------------------------------------ PDF ----------------------------------- */

const MONTHS_ID: Record<string, number> = {
  jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4,
  mei: 5, jun: 6, juni: 6, jul: 7, juli: 7, agt: 8, agu: 8, agustus: 8,
  sep: 9, september: 9, okt: 10, oktober: 10, nov: 11, november: 11, des: 12, desember: 12,
};

function monthNumber(name: string): number {
  const key = name.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
  return MONTHS_ID[key] ?? MONTHS_ID[key.slice(0, 3)] ?? 0;
}

function categoryFor(title: string): string {
  const t = title.toLowerCase();
  if (/libur|cuti/.test(t)) return "Libur";
  if (/ujian|asesmen|asesmen nasional|anbk|sumatif/.test(t)) return "Ujian";
  if (/semester/.test(t)) return "Semester";
  if (/rapat|komite/.test(t)) return "Rapat";
  if (/ppdb|daftar ulang/.test(t)) return "PPDB";
  if (/upacara|hari besar|hut|maulid|idul|natal|nyepi|waisak/.test(t)) return "Hari Besar";
  return DEFAULT_CATEGORY;
}

/**
 * Ekstrak agenda dari teks PDF kalender pendidikan.
 * Pola yang dikenali: "7 Juli 2026", "7-12 Juli 2026", "7 s.d. 12 Juli 2026",
 * "7/12/2026"; penanda "Semester N" dan "Tahun Ajaran YYYY/YYYY" dipakai
 * sebagai konteks (tidak menjadi agenda).
 */
export function parsePdfText(text: string): ParseResult {
  const events: ImportedEvent[] = [];
  const errors: string[] = [];
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

  let context = "";
  const RANGE = /(\d{1,2})\s*(?:-|–|s\.?d\.?)\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i;
  const SINGLE = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/i;
  const NUMERIC = /(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/;

  for (const line of lines) {
    const yearCtx = line.match(/tahun\s+ajaran\s+(\d{4})\s*\/\s*(\d{4})/i);
    if (yearCtx) { context = `TA ${yearCtx[1]}/${yearCtx[2]}`; continue; }
    const semester = line.match(/^semester\s+(\d)\b/i);
    if (semester && !RANGE.test(line) && !SINGLE.test(line)) { context = `Semester ${semester[1]}`; continue; }

    let date = "";
    let endDate: string | undefined;
    let matched = "";
    const r = line.match(RANGE);
    const s = !r ? line.match(SINGLE) : null;
    const n = !r && !s ? line.match(NUMERIC) : null;

    if (r) {
      const month = monthNumber(r[3]);
      if (!month) continue;
      date = isoDate(Number(r[4]), month, Number(r[1]));
      endDate = isoDate(Number(r[4]), month, Number(r[2]));
      matched = r[0];
    } else if (s) {
      const month = monthNumber(s[2]);
      if (!month) continue;
      date = isoDate(Number(s[3]), month, Number(s[1]));
      matched = s[0];
    } else if (n) {
      date = isoDate(Number(n[3]), Number(n[2]), Number(n[1]));
      matched = n[0];
    } else {
      continue;
    }
    if (endDate && endDate < date) endDate = undefined;

    const title = line.replace(matched, " ").replace(/^[\s\-–:.;,]+|[\s\-–:.;,]+$/g, "").replace(/\s+/g, " ").trim();
    if (!title) { errors.push(`Baris bertanggal tanpa nama kegiatan dilewati: “${line}”.`); continue; }
    events.push({
      title,
      date,
      endDate,
      category: categoryFor(title),
      description: context ? `Konteks dokumen: ${context}` : undefined,
      source: "pdf",
    });
  }

  if (!events.length) {
    errors.push("Tidak ada baris bertanggal yang terbaca dari teks PDF. Periksa pratinjau teks atau tambahkan agenda manual.");
  }
  return { events, errors };
}

/* ----------------------------------- XLSX ----------------------------------- */

/** Baris spreadsheet (sudah diubah menjadi objek per kolom) -> agenda. */
export function parseSpreadsheetRows(rows: Record<string, unknown>[]): ParseResult {
  const errors: string[] = [];
  const events: ImportedEvent[] = [];
  rows.forEach((row, i) => {
    const ev = rowToEvent(row, "xlsx", i, errors);
    if (ev) events.push(ev);
  });
  if (!events.length && !errors.length) errors.push("Spreadsheet kosong atau tanpa kolom judul/tanggal yang dikenali.");
  return { events, errors };
}

/* ---------------------------------- Gabungan -------------------------------- */

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const ACCEPTED_EXTENSIONS = [".ics", ".csv", ".json", ".pdf", ".xlsx"] as const;

export function sourceFromFileName(name: string): CalendarSource | null {
  const lower = name.toLowerCase();
  if (lower.endsWith(".ics") || lower.endsWith(".ical")) return "ics";
  if (lower.endsWith(".csv")) return "csv";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".xlsx")) return "xlsx";
  return null;
}

export function parseCalendarFile(name: string, text: string): ParseResult & { source: CalendarSource | null } {
  const source = sourceFromFileName(name);
  if (!source) return { source, events: [], errors: ["Format berkas tidak didukung. Gunakan .ics, .csv, .json, .pdf, atau .xlsx."] };
  if (text.length > MAX_IMPORT_BYTES) return { source, events: [], errors: ["Berkas terlalu besar (maksimum 2 MB)."] };
  if (source === "xlsx") return { source, events: [], errors: [".xlsx dibaca sebagai spreadsheet biner; gunakan jalur impor spreadsheet."] };
  const parsed =
    source === "ics" ? parseIcs(text)
      : source === "csv" ? parseCsv(text)
        : source === "pdf" ? parsePdfText(text)
          : parseJson(text);
  return { source, ...parsed };
}

/* ------------------------------ Rentang & dedupe ----------------------------- */

/** Agenda dalam rentang tanggal (berdasarkan tanggal mulai, inklusif). */
export function inDateRange(ev: ImportedEvent, from: string, to: string): boolean {
  if (from && ev.date < from) return false;
  if (to && ev.date > to) return false;
  return true;
}

const keyOf = (title: string, date: string): string => `${title.trim().toLowerCase()}|${date}`;

/**
 * Buang duplikat: di dalam berkas berdasarkan UID (bila ada) atau judul+tanggal,
 * dan terhadap agenda yang sudah ada di database (selalu judul+tanggal).
 */
export function dedupeEvents(
  events: ImportedEvent[],
  existing: { title: string; date: string }[] = [],
): { unique: ImportedEvent[]; duplicates: ImportedEvent[] } {
  const seenUid = new Set<string>();
  const seenKey = new Set<string>(existing.map((e) => keyOf(e.title, e.date)));
  const unique: ImportedEvent[] = [];
  const duplicates: ImportedEvent[] = [];
  for (const ev of events) {
    const uidKey = ev.uid ? `uid:${ev.uid}` : "";
    const tk = keyOf(ev.title, ev.date);
    if ((uidKey && seenUid.has(uidKey)) || seenKey.has(tk)) { duplicates.push(ev); continue; }
    if (uidKey) seenUid.add(uidKey);
    seenKey.add(tk);
    unique.push(ev);
  }
  return { unique, duplicates };
}
