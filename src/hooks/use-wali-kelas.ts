"use client";
import { useCallback, useEffect, useState } from "react";
import type { WaliKelasData } from "@/types/wali-kelas";
import { fetchWaliKelasData } from "@/lib/services/wali-kelas-service";

export function useWaliKelasData() {
  const [data, setData] = useState<WaliKelasData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Muat awal: setState hanya dari callback async (bukan sinkron di body effect).
  useEffect(() => {
    let active = true;
    fetchWaliKelasData()
      .then((d) => { if (active) setData(d); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : "Gagal memuat"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Untuk tombol coba lagi: dipanggil dari event handler, boleh mengubah state.
  const reload = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await fetchWaliKelasData()); }
    catch (e) { setError(e instanceof Error ? e.message : "Gagal memuat"); }
    finally { setLoading(false); }
  }, []);

  return { data, loading, error, reload };
}
