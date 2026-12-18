import { describe, expect, it } from "vitest";
import { sanitizeHtml, stripTags } from "./sanitize";

describe("sanitizeHtml", () => {
  it("mempertahankan tag dan atribut yang diizinkan", () => {
    const out = sanitizeHtml('<p class="intro">Halo <strong>dunia</strong></p><a href="https://smp45-3kdp.web.id">situs</a>');
    expect(out).toContain("<p");
    expect(out).toContain("<strong>dunia</strong>");
    expect(out).toContain('href="https://smp45-3kdp.web.id"');
  });

  it("membuang script, iframe, dan handler on*", () => {
    const out = sanitizeHtml('<script>alert(1)</script><iframe src="https://jahat.example"></iframe><p onclick="jahat()">aman</p>');
    expect(out).not.toMatch(/script|iframe|onclick/i);
    expect(out).toContain("aman");
  });

  it("membuang URL javascript: tetapi menyisakan teks tautan", () => {
    const out = sanitizeHtml('<a href="javascript:alert(1)">klik</a>');
    expect(out).not.toMatch(/javascript:/i);
    expect(out).toContain("klik");
  });

  it("menambahkan rel noopener noreferrer pada target=_blank", () => {
    const out = sanitizeHtml('<a href="https://contoh.sch.id" target="_blank">buka</a>');
    expect(out).toContain('rel="noopener noreferrer"');
  });

  it("membuang atribut style dan data-*", () => {
    const out = sanitizeHtml('<p style="color:red" data-x="1">teks</p>');
    expect(out).not.toMatch(/style=|data-x/);
    expect(out).toContain("teks");
  });
});

describe("stripTags", () => {
  it("menghapus tag dan merapikan spasi tepi", () => {
    expect(stripTags("<p>Halo <b>dunia</b></p>")).toBe("Halo dunia");
  });
});
