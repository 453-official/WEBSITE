"use client";
import { useCallback, useEffect, useState } from "react";
import type { StudentData } from "@/types/student";
import { fetchStudentData } from "@/lib/services/student-service";

export function useStudentData() {
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Muat awal: setState hanya dari callback async (bukan sinkron di body effect).
  useEffect(() => {
    let active = true;
    fetchStudentData()
      .then((d) => { if (active) setData(d); })
      .catch((e) => { if (active) setError(e instanceof Error ? e.message : "Gagal memuat data"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Untuk tombol coba lagi: dipanggil dari event handler, boleh mengubah state.
  const reload = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await fetchStudentData()); }
    catch (e) { setError(e instanceof Error ? e.message : "Gagal memuat data"); }
    finally { setLoading(false); }
  }, []);

  return { data, loading, error, reload };
}
