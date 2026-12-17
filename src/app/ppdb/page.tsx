import type { Metadata } from "next";
import { CalendarDays, CheckCircle2, ClipboardCheck, ClipboardList, FileText, HelpCircle, MessageCircle, Users } from "lucide-react";
import { Container, PageHero, SectionHeading, SimulatedBadge } from "@/components/school/common";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { PpdbForm } from "@/components/school/ppdb-form";
import { SITE } from "@/lib/site";
import { getPpdbSettings, getSchoolProfile } from "@/lib/data/site-server";
export const metadata: Metadata = { title: "PPDB", description: "Penerimaan Peserta Didik Baru SMP Empat Lima 3 Kedungpring: informasi, persyaratan, jadwal, alur, kuota, FAQ, dan formulir pendaftaran." };

const REQUIREMENTS = ["Kartu Keluarga", "Akta Kelahiran", "Rapor semester sebelumnya", "Ijazah/SKL (jika ada)", "Pas foto", "KTP orang tua/wali", "Surat keterangan sehat (jika ada)"];
const FLOW = [
  { title: "Informasi & Persyaratan", description: "Pelajari syarat, jadwal, dan kuota PPDB." },
  { title: "Siapkan Berkas", description: "Lengkapi dokumen persyaratan." },
  { title: "Daftar", description: "Isi formulir pendaftaran online dan unggah berkas." },
  { title: "Verifikasi Berkas", description: "Sekolah memverifikasi kelengkapan." },
  { title: "Pengumuman", description: "Hasil seleksi diumumkan." },
  { title: "Daftar Ulang", description: "Siswa diterima melakukan daftar ulang." },
];
const FAQ = [
  { q: "Apakah PPDB online sudah aktif?", a: "Sudah aktif. Calon peserta didik dapat mengisi formulir pendaftaran di halaman ini; data tersimpan ke basis data sekolah dan akan diverifikasi panitia." },
  { q: "Berapa kuota penerimaan?", a: "Informasi kuota resmi akan diumumkan melalui halaman ini dan Pengumuman. Kami tidak mencantumkan angka yang belum dikonfirmasi." },
  { q: "Apakah ada jalur khusus?", a: "Rincian jalur dan ketentuan akan disesuaikan dengan kebijakan sekolah." },
  { q: "Dokumen apa yang harus disiapkan?", a: "Lihat daftar persyaratan di atas. Kelengkapan final dikonfirmasi saat verifikasi." },
];

export const revalidate = 60;

export default async function Page() {
  const [{ settings }, { profile }] = await Promise.all([getPpdbSettings(), getSchoolProfile()]);
  const requirements = settings?.requirements?.length ? settings.requirements : REQUIREMENTS;
  const flow = (settings?.flow?.length ? settings.flow : FLOW).filter(
    (f) => !(/tes/i.test(f.title) && /wawancara/i.test(f.title))
  );
  const faq = settings?.faq?.length ? settings.faq : FAQ;
  return (
    <>
      <PageHero kicker="PPDB" title="Penerimaan Peserta Didik Baru (PPDB)" description={`Informasi pendaftaran ${SITE.name}.`} crumbs={[{ label: "PPDB" }]} image="/images/students.svg" />
      <Container className="py-12">
        {!settings && <div className="mb-6"><SimulatedBadge label="Informasi contoh — jadwal & kuota resmi sekolah" /></div>}

        <div className="grid gap-5 md:grid-cols-3">
          <Card className="border bg-card p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-royal/10 text-royal"><CalendarDays className="h-5 w-5" aria-hidden /></span><h3 className="mt-3 font-bold text-navy-deep">Jadwal</h3>{settings?.schedule?.length ? (<ul className="mt-1.5 grid gap-1.5 text-sm text-muted-foreground">{settings.schedule.map((s, i) => (<li key={i}><strong className="text-navy-deep">{s.phase}</strong>{(s.start || s.end) && <>: {s.start}{s.start && s.end ? " s/d " : ""}{s.end}</>}{s.description && <span className="block text-xs">{s.description}</span>}</li>))}</ul>) : (<p className="mt-1.5 text-sm text-muted-foreground">{settings?.registrationUrl ? <>PPDB{settings?.academicYear ? ` TP ${settings.academicYear}` : ""} telah dibuka. Jadwal tahapan resmi dapat dilihat di <a className="text-royal underline" href="/pengumuman">Pengumuman</a>.</> : <>Jadwal PPDB{settings?.academicYear ? ` TP ${settings.academicYear}` : ""} resmi akan diumumkan. Lihat <a className="text-royal underline" href="/pengumuman">Pengumuman</a>.</>}</p>)}</Card>
          <Card className="border bg-card p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-royal/10 text-royal"><Users className="h-5 w-5" aria-hidden /></span><h3 className="mt-3 font-bold text-navy-deep">Kuota</h3><p className="mt-1.5 text-sm text-muted-foreground">{settings?.quotaNote || "Kuota resmi diumumkan melalui halaman ini dan Pengumuman. Angka yang belum dikonfirmasi tidak dicantumkan."}</p></Card>
          <Card className="border bg-card p-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-royal/10 text-royal"><FileText className="h-5 w-5" aria-hidden /></span><h3 className="mt-3 font-bold text-navy-deep">Persyaratan</h3><p className="mt-1.5 text-sm text-muted-foreground">{requirements.length} dokumen. Lihat daftar lengkap di bawah.</p></Card>
        </div>

        {/* Alur: rute langkah horizontal ringkas (geser di HP, 6 kolom di desktop) */}
        <section className="mt-12" aria-label="Alur pendaftaran">
          <SectionHeading kicker="Alur" title="Alur Pendaftaran" className="mb-5" />
          <div className="relative -mx-4 px-4 sm:mx-0 sm:px-0">
            <ol className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-6 lg:overflow-visible lg:pb-0">
              {flow.map((f, i) => (
                <li key={`${f.title}-${i}`} className="relative min-w-[172px] snap-start lg:min-w-0">
                  {i < flow.length - 1 && (
                    <span aria-hidden className="absolute left-10 top-4 h-0.5 w-[calc(100%-2.25rem)] bg-gradient-to-r from-royal via-cyan-soft to-orange-soft" />
                  )}
                  <div className="relative z-10 flex items-center gap-2">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-royal to-cyan-soft text-sm font-black text-white shadow-md shadow-royal/25 ring-4 ring-cream">{i + 1}</span>
                  </div>
                  <Card className="mt-3 h-[calc(100%-2.75rem)] border bg-card p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-royal/30 hover:shadow-md">
                    <h4 className="text-[15px] font-bold leading-snug text-navy-deep">{f.title}</h4>
                    <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{f.description}</p>
                  </Card>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-1 text-xs text-muted-foreground lg:hidden">Geser untuk melihat langkah berikutnya.</p>
        </section>

        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          {/* Persyaratan */}
          <section aria-label="Persyaratan pendaftaran">
            <SectionHeading kicker="Syarat" title="Persyaratan" className="mb-5" />
            <Card className="border bg-card p-5"><ul className="grid gap-2.5">{requirements.map((r) => <li key={r} className="flex items-center gap-2.5 text-sm"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{r}</li>)}</ul></Card>
          </section>
          {/* FAQ */}
          <section aria-label="FAQ PPDB">
            <SectionHeading kicker="FAQ" title="Pertanyaan Umum" className="mb-5" />
            <Accordion multiple={false} className="w-full">
              {faq.map((f, i) => <AccordionItem key={i} value={`faq-${i}`}><AccordionTrigger><span className="flex items-center gap-2 text-left"><HelpCircle className="h-4 w-4 shrink-0 text-royal" aria-hidden />{f.q}</span></AccordionTrigger><AccordionContent className="text-muted-foreground">{f.a}</AccordionContent></AccordionItem>)}
            </Accordion>
          </section>
        </div>

        {/* CTA + formulir */}
        <section className="mt-12" aria-label="Pendaftaran" id="daftar">
          <Card className="mb-8 flex flex-col items-center gap-4 border-royal/20 bg-royal/5 p-6 text-center sm:flex-row sm:justify-between sm:text-left">
            <div><h3 className="font-bold text-navy-deep">Pendaftaran Telah Dibuka</h3><p className="text-sm text-muted-foreground">Isi formulir di bawah — data Anda tersimpan ke basis data sekolah dan akan diverifikasi panitia PPDB.</p></div>
            {settings?.registrationUrl ? (<Button asChild size="lg" className="bg-orange-soft font-bold text-navy-deep shadow-lg shadow-orange-soft/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-orange-soft/90"><a href={settings.registrationUrl} target="_blank" rel="noreferrer"><ClipboardList className="h-4 w-4" /> Daftar Sekarang</a></Button>) : (<Button asChild size="lg" className="bg-orange-soft font-bold text-navy-deep shadow-lg shadow-orange-soft/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-orange-soft/90"><a href="#daftar"><ClipboardList className="h-4 w-4" /> Daftar Sekarang</a></Button>)}
          </Card>

          <SectionHeading kicker="Formulir PPDB" title="Struktur Formulir Pendaftaran" description="Formulir pendaftaran calon peserta didik; data tersimpan ke basis data sekolah." className="mb-5" />
          <Card className="border bg-card p-5 sm:p-6"><PpdbForm docs={requirements} /></Card>
        </section>

        <Card className="mt-8 flex flex-wrap items-center gap-3 border bg-royal/5 p-5 text-sm">
          <ClipboardCheck className="h-5 w-5 text-royal" aria-hidden />
          <span>Siswa aktif yang akan melanjutkan ke tahun pelajaran berikutnya melakukan <a className="font-semibold text-royal underline" href="/daftar-ulang">daftar ulang di sini</a>.</span>
        </Card>

        {/* Kontak */}
        <Card className="mt-4 flex flex-wrap items-center gap-3 border bg-cream p-5 text-sm">
          <MessageCircle className="h-5 w-5 text-royal" aria-hidden />
          <span>Kontak PPDB: {settings?.contactNote || profile.whatsapp || SITE.contact.whatsapp || <em className="text-muted-foreground">Belum tersedia</em>}. Lihat <a className="text-royal underline" href="/kontak">Kontak</a>.</span>
        </Card>
      </Container>
    </>
  );
}
