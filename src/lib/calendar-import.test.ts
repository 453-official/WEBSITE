import { describe, expect, it } from "vitest";
import {
  MAX_IMPORT_BYTES,
  dedupeEvents,
  inDateRange,
  parseCalendarFile,
  parseCsv,
  parseIcs,
  parseJson,
  parsePdfText,
  parseSpreadsheetRows,
  sourceFromFileName,
  type ImportedEvent,
} from "./calendar-import";

const ics = (...lines: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...lines, "END:VCALENDAR"].join("\r\n");

describe("parseIcs", () => {
  it("agenda berjam dengan TZID Asia/Jakarta, kategori, deskripsi, UID", () => {
    const text = ics(
      "BEGIN:VEVENT",
      "UID:ev-1@sekolah",
      "SUMMARY:Rapat Kurikulum",
      "DTSTART;TZID=Asia/Jakarta:20260715T080000",
      "DTEND;TZID=Asia/Jakarta:20260715T100000",
      "CATEGORIES:Akademik",
      "DESCRIPTION:Baris pertama\\nbaris kedua",
      "END:VEVENT",
    );
    const { events, errors } = parseIcs(text);
    expect(errors).toHaveLength(0);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      uid: "ev-1@sekolah",
      title: "Rapat Kurikulum",
      date: "2026-07-15",
      endDate: undefined,
      category: "Akademik",
      description: "Baris pertama\nbaris kedua",
      source: "ics",
    });
  });

  it("agenda sepanjang hari: DTEND eksklusif menjadi hari terakhir inklusif", () => {
    const text = ics(
      "BEGIN:VEVENT",
      "SUMMARY:Masa Pengenalan Lingkungan Sekolah",
      "DTSTART;VALUE=DATE:20260717",
      "DTEND;VALUE=DATE:20260719",
      "END:VEVENT",
    );
    const { events } = parseIcs(text);
    expect(events[0]).toMatchObject({ title: "Masa Pengenalan Lingkungan Sekolah", date: "2026-07-17", endDate: "2026-07-18", category: "Akademik" });
  });

  it("waktu UTC dikonversi ke Asia/Jakarta, termasuk lintas tengah malam", () => {
    const text = ics(
      "BEGIN:VEVENT",
      "SUMMARY:Ujian",
      "DTSTART:20260630T170000Z",
      "END:VEVENT",
    );
    const { events } = parseIcs(text);
    expect(events[0].date).toBe("2026-07-01"); // 17:00Z = 00:00 WIB tanggal berikutnya
  });

  it("baris terlipat (folded) digabung kembali", () => {
    const text = ics(
      "BEGIN:VEVENT",
      "SUMMARY:Upacara Bendera Hari",
      "  Kemerdekaan",
      "DTSTART;VALUE=DATE:20260817",
      "END:VEVENT",
    );
    const { events } = parseIcs(text);
    // Penanda lipatan = satu spasi di awal baris lanjutan; spasi kedua milik teks asli.
    expect(events[0].title).toBe("Upacara Bendera Hari Kemerdekaan");
  });

  it("VEVENT tanpa SUMMARY dan tanpa DTSTART dilaporkan sebagai galat", () => {
    const text = ics(
      "BEGIN:VEVENT",
      "DTSTART;VALUE=DATE:20260701",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "SUMMARY:Tanpa tanggal",
      "END:VEVENT",
    );
    const { events, errors } = parseIcs(text);
    expect(events).toHaveLength(0);
    expect(errors.join(" ")).toMatch(/SUMMARY/);
    expect(errors.join(" ")).toMatch(/DTSTART/);
  });

  it("teks tanpa VEVENT memberi galat jelas", () => {
    const { events, errors } = parseIcs(ics());
    expect(events).toHaveLength(0);
    expect(errors[0]).toMatch(/VEVENT/);
  });
});

describe("parseCsv", () => {
  it("header Indonesia, tanggal DD/MM/YYYY, sel berkutip", () => {
    const text = [
      "judul,tanggal,kategori,deskripsi",
      '"ANBK, hari pertama",15/09/2026,Akademik,"Kelas VIII, IX"',
      "Libur Maulid,16-09-2026,Hari Besar,",
    ].join("\n");
    const { events, errors } = parseCsv(text);
    expect(errors).toHaveLength(0);
    expect(events[0]).toMatchObject({ title: "ANBK, hari pertama", date: "2026-09-15", category: "Akademik", description: "Kelas VIII, IX" });
    expect(events[1]).toMatchObject({ title: "Libur Maulid", date: "2026-09-16", category: "Hari Besar" });
  });

  it("delimiter titik koma dan alias kolom Inggris", () => {
    const text = ["Title;Start;End;Category", "Rapat Wali;2026-07-20;2026-07-20;Rapat"].join("\n");
    const { events } = parseCsv(text);
    expect(events[0]).toMatchObject({ title: "Rapat Wali", date: "2026-07-20", endDate: undefined, category: "Rapat" });
  });

  it("baris tanpa judul/tanggal dilewati dengan pesan", () => {
    const { events, errors } = parseCsv("judul,tanggal\n,2026-07-01\nTanpa tanggal,");
    expect(events).toHaveLength(0);
    expect(errors.length).toBe(2);
  });
});

describe("parseJson", () => {
  it("menerima larik agenda dengan alias Indonesia", () => {
    const { events, errors } = parseJson(JSON.stringify([
      { judul: "Rapat Komite", tanggal: "2026-08-01", kategori: "Rapat" },
      { title: "Lomba", date: "2026-08-17", end: "2026-08-18" },
    ]));
    expect(errors).toHaveLength(0);
    expect(events[0]).toMatchObject({ title: "Rapat Komite", date: "2026-08-01", category: "Rapat" });
    expect(events[1]).toMatchObject({ title: "Lomba", date: "2026-08-17", endDate: "2026-08-18" });
  });

  it("menerima objek { events: [...] } dan menolak JSON rusak", () => {
    expect(parseJson('{"events":[{"title":"A","date":"2026-07-01"}]}').events).toHaveLength(1);
    expect(parseJson("{bukan json").errors[0]).toMatch(/JSON tidak valid/);
    expect(parseJson('{"foo":1}').errors[0]).toMatch(/larik agenda/);
  });
});

describe("parsePdfText", () => {
  it("membaca tanggal Indonesia tunggal, rentang, dan numerik dari teks PDF", () => {
    const text = [
      "KALENDER PENDIDIKAN",
      "Tahun Ajaran 2026/2027",
      "Semester 1",
      "7 Juli 2026 Masuk Tahun Ajaran Baru",
      "7-12 Juli 2026 Masa Pengenalan Lingkungan Sekolah",
      "17 Agustus 2026 Upacara HUT RI",
      "7/12/2026 Rapat Komite",
    ].join("\n");
    const { events, errors } = parsePdfText(text);
    expect(errors).toHaveLength(0);
    expect(events).toHaveLength(4);
    expect(events[0]).toMatchObject({ title: "Masuk Tahun Ajaran Baru", date: "2026-07-07", source: "pdf" });
    expect(events[1]).toMatchObject({ title: "Masa Pengenalan Lingkungan Sekolah", date: "2026-07-07", endDate: "2026-07-12" });
    expect(events[2]).toMatchObject({ title: "Upacara HUT RI", date: "2026-08-17", category: "Hari Besar" });
    expect(events[3]).toMatchObject({ title: "Rapat Komite", date: "2026-12-07", category: "Rapat" });
    expect(events[0].description).toMatch(/Semester 1/);
  });

  it("teks tanpa baris bertanggal dilaporkan, bukan dikarang", () => {
    const { events, errors } = parsePdfText("Halaman tanpa tanggal apa pun.\nSemester 2");
    expect(events).toHaveLength(0);
    expect(errors[0]).toMatch(/Tidak ada baris bertanggal/);
  });
});

describe("parseSpreadsheetRows", () => {
  it("baris spreadsheet memakai alias kolom yang sama dengan CSV/JSON", () => {
    const { events, errors } = parseSpreadsheetRows([
      { Judul: "Rapat Wali", Tanggal: "2026-07-20", Kategori: "Rapat" },
      { title: "Lomba", date: "17/08/2026" },
    ]);
    expect(errors).toHaveLength(0);
    expect(events[0]).toMatchObject({ title: "Rapat Wali", date: "2026-07-20", category: "Rapat", source: "xlsx" });
    expect(events[1]).toMatchObject({ title: "Lomba", date: "2026-08-17" });
  });
});

describe("parseCalendarFile", () => {
  it("menolak ekstensi tidak dikenal dan berkas kebesaran", () => {
    expect(parseCalendarFile("data.txt", "x").errors[0]).toMatch(/tidak didukung/);
    expect(parseCalendarFile("besar.ics", "x".repeat(MAX_IMPORT_BYTES + 1)).errors[0]).toMatch(/terlalu besar/);
    expect(sourceFromFileName("kalender.ICS")).toBe("ics");
  });
});

describe("rentang & dedupe", () => {
  const ev = (title: string, date: string, uid?: string): ImportedEvent => ({ title, date, uid, category: "Akademik", source: "ics" });

  it("inDateRange inklusif di kedua ujung", () => {
    expect(inDateRange(ev("A", "2026-07-01"), "2026-07-01", "2027-06-30")).toBe(true);
    expect(inDateRange(ev("A", "2026-06-30"), "2026-07-01", "2027-06-30")).toBe(false);
    expect(inDateRange(ev("A", "2027-07-01"), "2026-07-01", "2027-06-30")).toBe(false);
  });

  it("dedupe UID di dalam berkas dan judul+tanggal terhadap database", () => {
    const events = [ev("Rapat", "2026-07-01", "uid-1"), ev("Rapat", "2026-07-01", "uid-1"), ev("Lomba", "2026-08-17"), ev("lomba", "2026-08-17")];
    const { unique, duplicates } = dedupeEvents(events, [{ title: "Sudah Ada", date: "2026-09-01" }]);
    expect(unique.map((e) => e.title)).toEqual(["Rapat", "Lomba"]);
    expect(duplicates).toHaveLength(2);
    const second = dedupeEvents([ev("Sudah Ada", "2026-09-01")], [{ title: "sudah ada", date: "2026-09-01" }]);
    expect(second.unique).toHaveLength(0);
    expect(second.duplicates).toHaveLength(1);
  });
});
