"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";
import { Container, PageHero } from "@/components/school/common";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface Cat { code: string; label: string; description?: string; dashboard_path: string; isPrimary?: boolean }

export default function Page() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [categories, setCategories] = useState<Cat[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Tujuan lanjutan (mis. alur SSO) dibawa lewat ?next= bila ada.
  const nextParam = (): string => {
    if (typeof window === "undefined") return "";
    const raw = new URLSearchParams(window.location.search).get("next") ?? "";
    return raw.startsWith("/") && !raw.startsWith("//") ? raw : "";
  };

  const pick = async (cat: Cat) => {
    setBusy(cat.code); setError(null);
    try {
      const res = await fetch("/api/category/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cat.code }),
      });
      if (!res.ok) throw new Error("gagal");
      window.location.assign(nextParam() || cat.dashboard_path);
    } catch {
      setError("Gagal memilih kategori. Coba lagi atau hubungi administrator.");
      setBusy(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/category/me", { cache: "no-store" })
      .then((r) => r.json())
      .then(async (d) => {
        if (cancelled) return;
        if (!d?.user) { router.replace("/login?next=/pilih-kategori"); return; }
        setName(d.user.name ?? "");
        const cats = (d.categories ?? []) as Cat[];
        setCategories(cats);
        // Kategori aktif sudah dipilih sebelumnya (cookie): jangan tampilkan
        // pemilih lagi di setiap alur SSO; langsung lanjut.
        const activeCode = typeof d.activeCode === "string" ? d.activeCode : null;
        const activeCat = activeCode ? cats.find((c) => c.code === activeCode) : undefined;
        if (activeCat) {
          router.replace(nextParam() || activeCat.dashboard_path);
          return;
        }
        if (cats.length === 1) {
          await pick(cats[0]);
        } else if (cats.length === 0) {
          router.replace("/akun");
        }
      })
      .catch(() => { if (!cancelled) setError("Gagal memuat kategori akses."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <PageHero kicker="Selamat Datang" title="Pilih Kategori Akses" description="Anda memiliki lebih dari satu kategori yang ditetapkan administrator. Pilih kategori yang ingin digunakan pada sesi ini." crumbs={[{ label: "Pilih Kategori" }]} />
      <Container className="max-w-2xl py-12">
        {loading ? <Card className="border bg-card p-6 text-sm text-muted-foreground">Memuat kategori akses…</Card> : (
          <div className="grid gap-4">
            {name && <p className="text-sm text-muted-foreground">Nama: <strong className="text-navy-deep">{name}</strong></p>}
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {categories.map((c) => (
              <button
                key={c.code}
                type="button"
                disabled={busy !== null}
                onClick={() => pick(c)}
                className="group flex items-center justify-between gap-3 rounded-2xl border bg-card p-5 text-left shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-royal/40 hover:shadow-lg"
              >
                <span className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-royal/10 text-royal"><ShieldCheck className="h-5 w-5" aria-hidden /></span>
                  <span>
                    <span className="block font-bold text-navy-deep">{c.label}{c.isPrimary ? " (utama)" : ""}</span>
                    {c.description && <span className="mt-0.5 block text-sm text-muted-foreground">{c.description}</span>}
                  </span>
                </span>
                {busy === c.code ? <Loader2 className="h-5 w-5 animate-spin text-royal" aria-hidden /> : <ArrowRight className="h-5 w-5 text-royal transition-transform group-hover:translate-x-1" aria-hidden />}
              </button>
            ))}
            <p className="text-center text-xs text-muted-foreground">Kategori hanya yang sudah ditetapkan dan disetujui administrator yang tampil di sini.</p>
          </div>
        )}
      </Container>
    </>
  );
}
