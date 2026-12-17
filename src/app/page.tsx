import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarDays, ChevronDown, ChevronRight, Clock, GraduationCap, HeartPulse,
  MapPin, Megaphone, MessageCircle, ShieldCheck, Sparkles, Star, Trophy, Users, Building2, Award, Flame,
} from "lucide-react";
import { SITE } from "@/lib/site";
import { getPublishedNews } from "@/lib/data/news-server";
import { getCalendarEvents, getPublishedAchievements, getPublishedAnnouncements, getPublishedGallery } from "@/lib/data/content-server";
import { getActiveStories, getHomepageSettings, getPublishedPrograms, getSchoolProfile, getSocialData } from "@/lib/data/site-server";
import { Container, SectionHeading, SimulatedBadge } from "@/components/school/common";
import { AnimatedCounter } from "@/components/school/animated-counter";
import { BarChart, DonutChart } from "@/components/school/charts";
import { Timeline } from "@/components/school/timeline";
import { KOSP, RAPOR_PENDIDIKAN_2025 } from "@/lib/data/kosp";
import { STUDENT_STATS, totalStudents } from "@/lib/data/students";
import { GTY_COUNT } from "@/lib/data/gty";
import { SocialPostCard } from "@/components/school/social";
import { StoriesSection } from "@/components/school/stories";
import { AnnouncementContent } from "@/components/school/announcement-content";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ articles: newsItems }, { items: achievementItems, source: achievementSource }, { items: announcementItems, source: announcementSource }, gallery, programData, socialData, stories, calendarData, homepageData, profileData] = await Promise.all([
    getPublishedNews(),
    getPublishedAchievements(),
    getPublishedAnnouncements(),
    getPublishedGallery(),
    getPublishedPrograms(),
    getSocialData(),
    getActiveStories(),
    getCalendarEvents(),
    getHomepageSettings(),
    getSchoolProfile(),
  ]);
  const hero = homepageData.settings;
  const schoolName = profileData.profile.name;
  const schoolTagline = profileData.profile.tagline;
  const visiSekolah = (profileData.profile.visi || SITE.visi).trim();
  const show = (key: string) => hero.sections[key] !== false;
  const latestNews = newsItems.slice(0, 3);
  const latestPhotos = [...gallery.photos].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 8);
  const featuredPrograms = programData.items.slice(0, 6);
  const achievements = achievementItems.filter((a) => a.status === "published").slice(0, 3);
  const announcements = announcementItems.filter((a) => a.status === "published").sort((a, b) => Number(b.priority) - Number(a.priority)).slice(0, 4);
  const socialPosts = socialData.posts.slice(0, 6);
  const events = [...calendarData.items].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 5);

  return (
    <>
      {/* ================= HERO ================= */}
      <section className="relative overflow-hidden bg-navy-deep text-white">
        <div className="absolute inset-0">
          <picture className="absolute inset-0">
              <source media="(max-width: 767px)" srcSet="/images/foto-sekolah-hero-760.webp" />
              <img src={hero.heroImage && hero.heroImage !== "/images/foto-sekolah-hero.jpg" ? hero.heroImage : "/images/foto-sekolah-hero.webp"} alt="Foto utama sekolah" className="h-full w-full object-cover opacity-25" fetchPriority="high" decoding="async" />
            </picture>
          <div className="absolute inset-0 bg-gradient-to-r from-navy-deep via-navy-deep/85 to-navy-deep/40" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-deep via-transparent to-navy-deep/50" />
          <div aria-hidden className="absolute inset-0 grid-pattern opacity-30" />
          <div aria-hidden className="anim-float-slow absolute -top-24 right-[12%] h-80 w-80 rounded-full bg-royal/35 blur-3xl" />
          <div aria-hidden className="anim-float-slower absolute -bottom-32 left-[6%] h-96 w-96 rounded-full bg-cyan-soft/15 blur-3xl" />
          <div aria-hidden className="absolute right-[30%] top-1/3 h-40 w-40 rounded-full bg-orange-soft/15 blur-3xl" />
        </div>
        <Container className="relative grid min-h-[78vh] items-center gap-10 py-16 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <Badge className="anim-fade-up mb-5 border-cyan-soft/30 bg-cyan-soft/10 text-cyan-soft backdrop-blur hover:bg-cyan-soft/20">
              <Sparkles className="mr-1 h-3.5 w-3.5" aria-hidden /> Website Resmi Sekolah
            </Badge>
            <h1 className="anim-fade-up-1 text-balance text-4xl font-bold leading-tight tracking-tight drop-shadow-lg sm:text-5xl lg:text-6xl">
              {hero.heroTitle || schoolName}
            </h1>
            <p className="anim-fade-up-2 mt-4 max-w-xl text-lg text-slate-200 sm:text-xl">{hero.heroSubtitle || schoolTagline}</p>
            <p className="anim-fade-up-2 mt-4 max-w-xl text-base text-slate-300">
              Sekolah Menengah Pertama di Majenang, Kecamatan Kedungpring, Kabupaten Lamongan, Jawa Timur — mengedepankan nilai religius,
              pendidikan karakter, prestasi akademik & nonakademik, kreativitas, kedisiplinan, dan hidup sehat.
            </p>
            <div className="anim-fade-up-2 mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-orange-soft font-bold text-navy-deep shadow-lg shadow-orange-soft/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-orange-soft/90 hover:shadow-xl hover:shadow-orange-soft/35">
                <Link href={hero.ctaPrimaryHref || "/ppdb"}>{hero.ctaPrimaryLabel || "Daftar PPDB"} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-white/5 text-white backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-cyan-soft/50 hover:bg-white/10 hover:text-white">
                <Link href={hero.ctaSecondaryHref || "/profil"}>{hero.ctaSecondaryLabel || "Profil Sekolah"}</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-white/5 text-white backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-cyan-soft/50 hover:bg-white/10 hover:text-white">
                <Link href="/kontak">Hubungi Kami</Link>
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-300">
              <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-cyan-soft" aria-hidden /> Jl. Raya Waduk Gondang, Ds. Majenang, Kec. Kedungpring, Lamongan, Jawa Timur</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-cyan-soft" aria-hidden /> {SITE.foundation}</span>
            </div>
          </div>

          {/* Hero card: sambutan ringkas + statistik */}
          <div className="glass-dark anim-fade-up-2 hidden rounded-3xl p-6 shadow-2xl shadow-navy-deep/50 ring-1 ring-white/15 transition-transform duration-500 hover:-translate-y-1 lg:block">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-royal text-white"><GraduationCap className="h-6 w-6" aria-hidden /></span>
              <div>
                <p className="text-xs uppercase tracking-wider text-cyan-soft">Kepala Sekolah</p>
                <p className="font-bold text-white">{SITE.principal}</p>
              </div>
            </div>
            <blockquote className="mt-4 border-l-2 border-orange-soft pl-4 text-sm italic leading-relaxed text-slate-200">
              “{visiSekolah}”
            </blockquote>
            <div className="mt-6 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-300">Kurikulum</p><p className="text-sm font-bold text-white">Merdeka</p></div>
              <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-300">Jenjang</p><p className="text-sm font-bold text-white">SMP</p></div>
              <div className="rounded-xl bg-white/5 p-3"><p className="text-xs text-slate-300">Karakter</p><p className="text-sm font-bold text-white">Religius</p></div>
            </div>
          </div>
        </Container>
        <a href="#sambutan" aria-label="Gulir ke sambutan kepala sekolah" className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300 transition-colors hover:text-cyan-soft md:flex">
          Jelajahi
          <ChevronDown className="h-5 w-5 animate-bounce" aria-hidden />
        </a>
      </section>

      {/* ================= CERITA BERANDA (1×24 jam; kosong = tidak tampil) ================= */}
      <StoriesSection stories={stories} />

      {/* ================= SAMBUTAN KEPALA SEKOLAH ================= */}
      {show("showWelcome") && (<>
      <section id="sambutan" className="scroll-mt-24 py-10 sm:py-12">
        <Container className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-2xl border bg-muted shadow-xl">
            <Image src="/images/profile.svg" alt={`Foto ${SITE.principal}`} fill sizes="(max-width: 1024px) 80vw, 25vw" className="object-cover" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-deep/90 to-transparent p-4">
              <p className="font-bold text-white">{SITE.principal}</p>
              <p className="text-xs text-slate-200">{SITE.principalTitle}</p>
            </div>
          </div>
          <div>
            <SectionHeading kicker="Sambutan" title={`Sambutan dari ${SITE.principalTitle}`} className="mb-5" />
            <p className="leading-relaxed text-muted-foreground">
              Assalamu&apos;alaikum warahmatullahi wabarakatuh. Selamat datang di website resmi <strong className="text-navy-deep">{SITE.name}</strong>.
              Sebagai Kepala Sekolah, saya mengundang seluruh siswa, orang tua, guru, tenaga kependidikan, dan masyarakat untuk
              mengenal lebih dekat sekolah kami — lingkungan belajar yang religius, disiplin, kreatif, dan sehat.
            </p>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Kami berkomitmen mencetak generasi yang berakhlak mulia, berprestasi dalam akademik maupun nonakademik,
              serta siap bersaing di era yang terus berkembang. Website ini hadir sebagai pusat informasi dan dokumentasi
              kegiatan sekolah secara terbuka dan transparan.
            </p>
            <div className="mt-6">
              <Button asChild variant="outline">
                <Link href="/profil/sambutan-kepala-sekolah">Baca sambutan lengkap <ArrowRight className="h-4 w-4" /></Link>
              </Button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">Sambutan penuh pada halaman Profil.</p>
          </div>
        </Container>
      </section>

      </>)}
      {/* ================= PROFIL SINGKAT ================= */}
      {show("showAbout") && (<>
      <section className="bg-cream py-10 sm:py-12">
        <Container className="grid items-center gap-10 lg:grid-cols-2">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border shadow-lg">
            <Image src="/images/foto-sekolah.webp" alt="Foto sekolah" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
          </div>
          <div>
            <SectionHeading kicker="Tentang Kami" title="Profil Singkat Sekolah" className="mb-5" />
            <p className="leading-relaxed text-muted-foreground">
              <strong className="text-navy-deep">{SITE.name}</strong> adalah Sekolah Menengah Pertama di Majenang, Kecamatan Kedungpring,
              Kabupaten Lamongan, Jawa Timur. Sekolah berada di bawah naungan <strong className="text-navy-deep">{SITE.foundation}</strong> dan
              menjunjung visi: <em>“{visiSekolah}”</em>
            </p>
            <ul className="mt-5 grid gap-2.5 text-sm">
              {[
                [ShieldCheck, "Nilai religius & pendidikan karakter"],
                [Trophy, "Prestasi akademik & nonakademik"],
                [Sparkles, "Kreativitas & inovasi"],
                [Users, "Kedisiplinan & keterlibatan siswa"],
                [HeartPulse, "Lingkungan sekolah yang sehat"],
                [BookOpen, "Semangat adaptif terhadap teknologi"],
              ].map(([Icon, label]) => (
                <li key={label as string} className="flex items-center gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-royal/10 text-royal"><Icon className="h-4 w-4" aria-hidden /></span>
                  {label as string}
                </li>
              ))}
            </ul>
            <div className="mt-6"><Button asChild variant="outline"><Link href="/profil">Jelajahi Profil Sekolah <ArrowRight className="h-4 w-4" /></Link></Button></div>
          </div>
        </Container>
      </section>

      </>)}
      {/* ================= STATISTIK & INFOGRAFIS ================= */}
      {show("showStats") && (<>
      <section className="py-10 sm:py-12">
        <Container>
          <SectionHeading
            kicker="Data Sekolah"
            title="Statistik & Infografis"
            description="Angka peserta didik resmi TP 2026/2027. Data Rapor Pendidikan resmi."
            align="center"
            className="mb-6"
          />
          <div className="mb-6 flex justify-center"><SimulatedBadge label={`Data resmi · TP ${STUDENT_STATS.academicYear}`} /></div>

          {/* Stat cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Users, label: "Peserta Didik", value: totalStudents(STUDENT_STATS) ?? 0, accent: "from-royal to-cyan-soft" },
              { icon: GraduationCap, label: "Guru Tetap Yayasan (GTY)", value: GTY_COUNT, accent: "from-cyan-soft to-royal" },
              { icon: Building2, label: "Rombongan Belajar", value: 0, accent: "from-orange-soft to-amber-500" },
              { icon: Trophy, label: "Prestasi", value: 0, accent: "from-emerald-500 to-cyan-soft" },
            ].map((s) => (
              <Card key={s.label} className="hover-lift overflow-hidden border bg-card p-0 hover:border-royal/30">
                <div className={`h-1.5 bg-gradient-to-r ${s.accent}`} aria-hidden />
                <div className="p-5">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-royal/10 text-royal"><s.icon className="h-5 w-5" aria-hidden /></span>
                  <p className="mt-3 text-3xl font-bold text-navy-deep"><AnimatedCounter value={s.value} /></p>
                  <p className="text-sm text-muted-foreground">{s.label}</p>
                  <p className="mt-1 text-xs italic text-muted-foreground">{s.label === "Peserta Didik" ? `P ${STUDENT_STATS.total.perempuan} · L ${STUDENT_STATS.total.lakiLaki} · TP ${STUDENT_STATS.academicYear}` : "dikelola administrator"}</p>
                </div>
              </Card>
            ))}
          </div>

          {/* Charts */}
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <Card className="border bg-card p-6">
              <DonutChart
                title="Komposisi Peserta Didik per Kelas"
                totalLabel="Siswa"
                data={[
                  { label: "Kelas VII", value: (STUDENT_STATS.kelas7.perempuan ?? 0) + (STUDENT_STATS.kelas7.lakiLaki ?? 0) },
                  { label: "Kelas VIII", value: (STUDENT_STATS.kelas8.perempuan ?? 0) + (STUDENT_STATS.kelas8.lakiLaki ?? 0) },
                  { label: "Kelas IX", value: (STUDENT_STATS.kelas9.perempuan ?? 0) + (STUDENT_STATS.kelas9.lakiLaki ?? 0) },
                ]}
              />
              <p className="mt-3 text-xs text-muted-foreground">Data resmi TP {STUDENT_STATS.academicYear}; dapat diperbarui via dashboard.</p>
            </Card>
            <Card className="border bg-card p-6">
              <BarChart
                title="Perkembangan Kegiatan Sekolah (contoh)"
                data={[
                  { label: "2023/2024", value: 0 },
                  { label: "2024/2025", value: 0 },
                  { label: "2025/2026", value: 0 },
                ]}
              />
              <p className="mt-3 text-xs text-muted-foreground">Data contoh; sesuaikan melalui dashboard statistik.</p>
            </Card>
          </div>

          <div className="mt-6 text-center"><Button asChild variant="outline"><Link href="/profil/fasilitas">Lihat data fasilitas</Link></Button></div>
        </Container>
      </section>

      </>)}
      {/* ================= RAPOR PENDIDIKAN 2025 (DATA RESMI KOSP) ================= */}
      {show("showRapor") && (<>
      <section className="bg-cream py-10 sm:py-12">
        <Container className="max-w-4xl">
          <SectionHeading kicker={`Sumber resmi · KOSP TP ${KOSP.academicYear}`} title="Rapor Pendidikan 2025" description="Capaian riil sekolah (bukan data simulasi). Menjadi dasar Perencanaan Berbasis Data (PBD) siklus Identifikasi–Refleksi–Benahi (IRB)." align="center" className="mb-8" />
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="border bg-white p-5 text-center"><p className="text-3xl font-bold text-royal"><AnimatedCounter value={RAPOR_PENDIDIKAN_2025.literasiKompetensiMin} decimals={2} suffix="%" /></p><p className="mt-1 text-sm font-semibold text-navy-deep">Literasi</p><p className="text-xs text-muted-foreground">mencapai kompetensi minimum · Kategori {RAPOR_PENDIDIKAN_2025.kategori}</p></Card>
            <Card className="border bg-white p-5 text-center"><p className="text-3xl font-bold text-royal"><AnimatedCounter value={RAPOR_PENDIDIKAN_2025.numerasiKompetensiMin} decimals={2} suffix="%" /></p><p className="mt-1 text-sm font-semibold text-navy-deep">Numerasi</p><p className="text-xs text-muted-foreground">mencapai kompetensi minimum · Kategori {RAPOR_PENDIDIKAN_2025.kategori}</p></Card>
            <Card className="border bg-white p-5 text-center"><p className="text-3xl font-bold text-royal"><AnimatedCounter value={RAPOR_PENDIDIKAN_2025.karakterRerata} decimals={2} /></p><p className="mt-1 text-sm font-semibold text-navy-deep">Karakter</p><p className="text-xs text-muted-foreground">skor rerata · Kategori {RAPOR_PENDIDIKAN_2025.kategori}</p></Card>
          </div>
          <div className="mt-4 text-center"><Button asChild variant="outline"><Link href="/akademik/kosp">Lihat KOSP & sumber resmi <ArrowRight className="h-4 w-4" /></Link></Button></div>
        </Container>
      </section>

      </>)}
      {/* ================= PROGRAM UNGGULAN ================= */}
      {show("showPrograms") && (<>
      <section className="bg-navy-deep py-12 text-white sm:py-14">
        <Container>
          <SectionHeading kicker="Program Unggulan" title="Program Sekolah" description="Berbagai program unggulan untuk mengembangkan potensi siswa secara utuh." align="center" className="mb-7 [&_h2]:text-white [&_p]:text-slate-300" />
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {featuredPrograms.map((p) => (
              <Link key={p.id} href="/program" className="group glass-dark relative flex h-full flex-col rounded-2xl p-4 transition-all duration-300 hover:-translate-y-1 hover:border-cyan-soft/40 hover:shadow-lg hover:shadow-black/20 active:scale-[0.99]">
                <ArrowUpRight className="absolute right-3.5 top-3.5 h-4 w-4 text-cyan-soft opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-[linear-gradient(135deg,#1e4fd6,#5cc8f2)] text-white shadow-sm ring-1 ring-white/20"><Flame className="h-[18px] w-[18px]" aria-hidden /></span>
                <h3 className="mt-3 line-clamp-2 text-[15px] font-bold leading-snug text-white group-hover:text-cyan-soft">{p.title}</h3>
                {(p.field || p.academicYear) && (
                  <p className="mt-2 flex flex-wrap items-center gap-1.5">
                    {p.field && <span className="rounded-full bg-cyan-soft/15 px-2 py-0.5 text-[11px] font-bold text-cyan-soft ring-1 ring-cyan-soft/30">{p.field}</span>}
                    {p.academicYear && <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-slate-200 ring-1 ring-white/15">{p.academicYear}</span>}
                  </p>
                )}
                <p className="mt-2 flex-1 text-[13px] leading-relaxed text-slate-300 line-clamp-3">{p.summary}</p>
                {p.pic && <p className="mt-2 truncate text-[11px] text-slate-400">PJ: {p.pic}</p>}
                <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-cyan-soft">Pelajari <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" aria-hidden /></span>
              </Link>
            ))}
          </div>
          <div className="mt-8 text-center"><Button asChild size="lg" className="bg-orange-soft text-navy-deep hover:bg-orange-soft/90"><Link href="/program">Semua Program <ArrowRight className="h-4 w-4" /></Link></Button></div>
        </Container>
      </section>

      </>)}
      {/* ================= BERITA TERBARU ================= */}
      {show("showNews") && (<>
      <section className="py-12 sm:py-14">
        <Container>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <SectionHeading kicker="Berita & Artikel" title="Berita Terbaru" description="Berita dan informasi kegiatan sekolah yang dikelola melalui dashboard." />
            <Button asChild variant="outline"><Link href="/berita">Semua Berita <ArrowRight className="h-4 w-4" /></Link></Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latestNews.map((n) => (
              <Card key={n.id} className="group h-full overflow-hidden border bg-card p-0 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:scale-[0.99]">
                <Link href={`/berita/${n.slug}`} className="flex h-full flex-col">
                  <div className="relative aspect-[16/9] shrink-0 overflow-hidden bg-muted">
                    <Image src={n.thumbnail} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                    <span className="absolute left-2.5 top-2.5 max-w-[80%] truncate rounded-full bg-royal/95 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">{n.category}</span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3 shrink-0" aria-hidden />
                      <span className="shrink-0">{new Date(n.publishedAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })}</span>
                      {n.author && <span className="truncate">· {n.author}</span>}
                    </p>
                    <h3 className="mt-1.5 line-clamp-2 text-[15px] font-bold leading-snug text-navy-deep group-hover:text-royal">{n.title}</h3>
                    <p className="mt-1.5 line-clamp-2 flex-1 text-[13px] leading-relaxed text-muted-foreground">{n.summary}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-royal">Baca berita <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
                  </div>
                </Link>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      </>)}
      {/* ================= GALERI KEGIATAN TERBARU ================= */}
      {show("showGallery") && (<>
      <section className="bg-cream py-12 sm:py-14">
        <Container>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <SectionHeading kicker="Dokumentasi" title="Galeri Kegiatan Terbaru" description={gallery.source === "mock" ? "Foto kegiatan sekolah (contoh)." : "Foto kegiatan sekolah."} />
            <Button asChild variant="outline"><Link href="/galeri">Buka Galeri <ArrowRight className="h-4 w-4" /></Link></Button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {latestPhotos.map((p) => (
              <Link key={p.id} href="/galeri" className="group relative aspect-square overflow-hidden rounded-xl border bg-muted transition-transform duration-300 active:scale-[0.98]" aria-label={p.caption || "Foto kegiatan sekolah"}>
                <Image src={p.src} alt={p.caption} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition-transform duration-500 group-hover:scale-110" />
                {p.caption && <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-2.5 pt-6 text-[11px] font-medium leading-snug text-white line-clamp-2 transition-opacity duration-300 lg:opacity-0 lg:group-hover:opacity-100">{p.caption}</span>}
              </Link>
            ))}
          </div>
        </Container>
      </section>

      </>)}
      {/* ================= PRESTASI ================= */}
      {show("showAchievements") && (<>
      <section className="py-12 sm:py-14">
        <Container>
          <SectionHeading kicker="Prestasi" title="Prestasi Siswa" description="Publikasi prestasi akademik & nonakademik sekolah." align="center" className="mb-7" />
          {achievements.length === 0 ? (
            <p className="text-center text-muted-foreground">Belum ada prestasi dipublikasikan.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {achievements.map((a) => (
                <Card key={a.id} className="h-full overflow-hidden border bg-card p-0 shadow-sm transition-shadow duration-300 hover:shadow-md">
                  <div className="relative aspect-[16/9] bg-muted">
                    <Image src={a.photo} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />
                    <span className="absolute bottom-2.5 left-2.5 grid h-9 w-9 place-items-center rounded-full bg-orange-soft text-navy-deep shadow-md ring-4 ring-white/90" aria-hidden>
                      <Trophy className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="p-4">
                    {a.category && <Badge variant="outline" className="border-orange-soft/50 bg-orange-soft/10 text-[11px] font-semibold text-orange-700">{a.category}</Badge>}
                    <h3 className="mt-2 line-clamp-2 text-[15px] font-bold leading-snug text-navy-deep">{a.title}</h3>
                    {(a.studentName || a.level) && (
                      <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-royal">
                        <Star className="h-3.5 w-3.5 shrink-0 fill-orange-soft text-orange-soft" aria-hidden />
                        <span className="truncate">{a.studentName}{a.studentName && a.level ? " · " : ""}{a.level}</span>
                      </p>
                    )}
                    {a.description && <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{a.description}</p>}
                  </div>
                </Card>
              ))}
            </div>
          )}
          <div className="mt-8 text-center"><Button asChild variant="outline"><Link href="/prestasi">Semua Prestasi <ArrowRight className="h-4 w-4" /></Link></Button></div>
        </Container>
      </section>

      </>)}
      {/* ================= PENGUMUMAN ================= */}
      {show("showAnnouncements") && (<>
      <section className="bg-cream py-10 sm:py-12">
        <Container className="grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
          <div>
            <SectionHeading kicker="Papan Informasi Digital" title="Pengumuman" className="mb-6" />
            <ul className="grid gap-3">
              {announcements.map((a) => (
                <li key={a.id} className="flex gap-3 rounded-xl border bg-card p-4 shadow-sm">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${a.priority ? "bg-orange-soft text-navy-deep" : "bg-royal/10 text-royal"}`}>
                    <Megaphone className="h-[18px] w-[18px]" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {a.priority && <Badge className="border-0 bg-orange-soft px-2 py-0 text-[11px] text-navy-deep">Prioritas</Badge>}
                      <Badge variant="outline" className="px-2 py-0 text-[11px]">{a.type}</Badge>
                    </div>
                    <h3 className="mt-1.5 text-[15px] font-bold leading-snug text-navy-deep [text-wrap:balance]">{a.title}</h3>
                    <div className="mt-1.5">
                      <AnnouncementContent content={a.content} />
                    </div>
                    {(a.startsAt || a.endsAt) && (
                      <p className="mt-2 text-xs text-muted-foreground">Berlaku: {a.startsAt ? new Date(a.startsAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "…"} – {a.endsAt ? new Date(a.endsAt).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "…"}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-5"><Button asChild variant="outline"><Link href="/pengumuman">Semua Pengumuman <ArrowRight className="h-4 w-4" /></Link></Button></div>
          </div>

          {/* Kalender kegiatan */}
          {show("showCalendar") && <Card className="border bg-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-bold text-navy-deep"><CalendarDays className="h-5 w-5 text-royal" aria-hidden /> Kalender Kegiatan</h3>
              {calendarData.source === "mock" && <Badge variant="outline">Contoh</Badge>}
            </div>
            <ul className="grid gap-3">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="w-14 shrink-0 rounded-lg bg-royal p-1.5 text-center text-white">
                    <span className="block text-lg font-bold leading-none">{new Date(e.date).getDate()}</span>
                    <span className="block text-[10px] uppercase tracking-wide">{new Date(e.date).toLocaleDateString("id-ID", { month: "short" })}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy-deep">{e.title}</p>
                    <p className="text-xs text-muted-foreground">{e.category}{e.endDate ? ` · s/d ${new Date(e.endDate).toLocaleDateString("id-ID")}` : ""}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4"><Button asChild variant="outline" size="sm" className="w-full"><Link href="/akademik/kalender-akademik">Lihat Kalender <ArrowRight className="h-4 w-4" /></Link></Button></div>
          </Card>}
        </Container>
      </section>

      </>)}
      {/* ================= PERKEMBANGAN KEGIATAN (TIMELINE) ================= */}
      {show("showTimeline") && (<>
      <section className="py-10 sm:py-12">
        <Container className="max-w-4xl">
          <SectionHeading kicker="Perkembangan Kegiatan Sekolah" title="Infographic Timeline" description={hero.timeline.length ? "Garis waktu perkembangan kegiatan sekolah." : "Garis waktu perkembangan kegiatan (contoh)."} align="center" className="mb-6" />
          <Timeline
            title="Dokumentasi Tahunan"
            items={hero.timeline.length ? hero.timeline : [
              { year: "2023/2024", title: "Peningkatan program literasi & numerasi", description: "Contoh entri timeline." },
              { year: "2024/2025", title: "Perkuatan kegiatan keagamaan & karakter", description: "Contoh entri timeline." },
              { year: "2025/2026", title: "Digitalisasi informasi & dokumentasi sekolah", description: "Contoh entri timeline." },
            ]}
          />
          <p className="mt-4 text-center text-xs text-muted-foreground">Dokumentasi tahunan sekolah.</p>
        </Container>
      </section>

      </>)}
      {/* ================= MEDIA SOSIAL ================= */}
      {show("showSocial") && (<>
      <section className="py-10 sm:py-12">
        <Container>
          <SectionHeading kicker="Terhubung" title="Media Sosial" description="Akun dan postingan resmi sekolah." align="center" className="mb-8" />
          {socialPosts.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{socialPosts.map((p) => <SocialPostCard key={p.id} post={p} />)}</div>
          )}
          <div className="mt-8 text-center"><Button asChild variant="outline"><Link href="/media-sosial">Social Media Gallery <ArrowRight className="h-4 w-4" /></Link></Button></div>
        </Container>
      </section>

      </>)}
      {/* ================= LOKASI ================= */}
      {show("showMap") && (<>
      <section className="bg-cream py-10 sm:py-12">
        <Container className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <SectionHeading kicker="Kunjungi Kami" title="Lokasi Sekolah" className="mb-5" />
            <ul className="grid gap-3 text-sm">
              <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-royal" aria-hidden /><span>{SITE.address.street}, Ds. {SITE.address.kelurahan}, Kec. {SITE.address.kecamatan}, {SITE.address.kota}, {SITE.address.provinsi}, Indonesia</span></li>
              <li className="flex items-start gap-2.5"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-royal" aria-hidden /><span>WhatsApp: {profileData.profile.whatsapp || SITE.contact.whatsapp || <em className="text-muted-foreground">Belum tersedia</em>}</span></li>
            </ul>
            <div className="mt-5 flex gap-3">
              <Button asChild><Link href="/kontak">Kontak & Peta <ArrowRight className="h-4 w-4" /></Link></Button>
              <Button asChild variant="outline"><Link href="/ppdb">PPDB</Link></Button>
            </div>
          </div>
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border bg-muted">
            <iframe
              title="Peta lokasi SMP Empat Lima 3 Kedungpring"
              src="https://www.google.com/maps?q=SMP%20Empat%20Lima%203%20Kedungpring%20Lamongan&output=embed"
              className="absolute inset-0 h-full w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </Container>
      </section></>)}
        </>
  );
}
