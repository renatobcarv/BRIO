import Link from "next/link";
import { Card, Verse } from "@/components/ui";
import { BibleTab, JournalTab, StudyTab } from "@/components/spirit/spirit";
import { TodayRoom } from "@/components/spirit/today-room";
import { nextChapter, planStatus, type BiblePlan } from "@/lib/bible";
import { PagesGallery, type PageCard } from "@/components/spirit/pages";
import { StudyQuizButton } from "@/components/quiz/study-button";
import { addDays, daysInMonth, dow, monthEnd, monthStart, todayISO, weekdayShort } from "@/lib/date";
import { dayStreak } from "@/lib/streak-days";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
const TABS = [["hoje", "Hoje", "☀"], ["biblia", "Bíblia", "✦"], ["estudo", "Estudo", "✎"], ["paginas", "Páginas", "❖"], ["diario", "Diário", "❦"]] as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const tab = (await searchParams).aba ?? "hoje";
  const sb = await createClient();
  const today = todayISO(), m = monthStart(today), dim = daysInMonth(m);
  const [studies, bible, journal, cfg] = await Promise.all([
    sb.from("study_entries").select("id,date,type,material,minutes,takeaway").gte("date", addDays(today, -400)).order("date", { ascending: false }),
    sb.from("bible_reading").select("book,chapter,date_read"),
    tab === "diario" ? sb.from("journal_entries").select("id,date,kind,text").order("date", { ascending: false }).order("created_at", { ascending: false }).limit(1000) : Promise.resolve({ data: [] }),
    sb.from("settings").select("prefs").maybeSingle(),
  ]);
  const plan = (((cfg.data?.prefs ?? {}) as { biblePlan?: BiblePlan | null }).biblePlan) ?? null;
  const readAll = bible.data ?? [];
  const status = plan ? planStatus(plan, readAll.length, today) : null;
  const st = studies.data ?? [];
  const pq = await sb.from("spirit_pages").select("id,title,kind,cover_path,bible_book,bible_chapter,updated_at,content").order("pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(300);
  const praw = pq.error ? [] : pq.data ?? [];
  const covers = praw.map((p) => p.cover_path).filter(Boolean) as string[];
  const cs = covers.length && tab === "paginas" ? (await sb.storage.from("privado").createSignedUrls(covers, 3600)).data ?? [] : [];
  const pages: PageCard[] = praw.map((p) => ({ id: p.id, title: p.title, kind: p.kind, bible_book: p.bible_book, bible_chapter: p.bible_chapter, updated_at: p.updated_at,
    cover: cs.find((x) => x.path === p.cover_path)?.signedUrl ?? null, excerpt: String(p.content).replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/[#>*=+`_-]/g, "").replace(/\s+/g, " ").trim().slice(0, 140) }));
  const chapterNotes = pages.filter((p) => p.bible_book).map((p) => ({ id: p.id, title: p.title, book: p.bible_book!, chapter: p.bible_chapter }));
  const jt = await sb.from("journal_entries").select("kind").eq("date", today);
  const kindsToday = new Set((jt.data ?? []).map((x) => x.kind));
  const monthSt = st.filter((s) => s.date >= m && s.date <= monthEnd(m));
  const mins = new Map<string, number>();
  for (const s of monthSt) mins.set(s.date, (mins.get(s.date) ?? 0) + s.minutes);
  const streak = dayStreak(new Set(st.map((s) => s.date)), today);
  const bibleStreak = dayStreak(new Set((bible.data ?? []).map((b) => b.date_read)), today);

  const studyToday = st.filter((x) => x.date === today).reduce((a, x) => a + x.minutes, 0);
  const days = new Set([...st.map((x) => x.date), ...readAll.map((r) => r.date_read)]);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d) => ({ date: d, on: days.has(d) }));

  return (
    <div className="pb-10">
      {/* Navegação do Recanto */}
      <nav aria-label="Áreas do espiritual" className="sticky top-[calc(env(safe-area-inset-top)+8px)] z-20 mb-6 flex justify-center">
        <div className="rc-glass flex max-w-full gap-1 overflow-x-auto !rounded-full p-1.5 [scrollbar-width:none]">
          {TABS.map(([k, l, ic]) => (
            <Link key={k} href={`/espiritual?aba=${k}`} aria-current={tab === k ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition ${tab === k ? "bg-[#f2dfae] text-[#1a1408] shadow-[0_0_24px_rgba(242,223,174,.5)]" : "text-white/70 hover:text-white"}`}>
              <span aria-hidden>{ic}</span>{l}</Link>))}
        </div>
      </nav>
      {tab === "hoje" ? (
        <TodayRoom today={today} studyMin={studyToday} next={nextChapter(readAll)} week={week} plan={status ? { todayTarget: status.todayTarget, diff: status.diff } : null}
          done={{ leitura: readAll.some((b) => b.date_read === today), estudo: studyToday > 0, oracao: kindsToday.has("oracao"), gratidao: kindsToday.has("gratidao") }} />
      ) : tab === "paginas" ? <PagesGallery pages={pages} ready={!pq.error} />
        : tab === "biblia" ? <BibleTab read={readAll} streak={bibleStreak} notes={chapterNotes} plan={plan} status={status} />
        : tab === "diario" ? <JournalTab entries={journal.data ?? []} />
        : <div className="grid gap-4">
            <StudyQuizButton today={today} minutesToday={studyToday} />
            <Card>
              <div className="grid grid-cols-3 gap-3">
                <div><p className="label">Dias no mês</p><p className="num text-3xl">{mins.size}</p></div>
                <div><p className="label">Minutos</p><p className="num text-3xl">{monthSt.reduce((a, s) => a + s.minutes, 0)}</p></div>
                <div><p className="label">Sequência</p><p className="num text-3xl text-gold">{streak}</p></div>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center mt-4">
                {weekdayShort.map((d) => <span key={d} className="label text-[10px]">{d}</span>)}
                {Array.from({ length: dow(m) }).map((_, i) => <span key={"b" + i} />)}
                {Array.from({ length: dim }).map((_, i) => {
                  const d = addDays(m, i), v = mins.get(d) ?? 0, a = v ? Math.min(1, 0.3 + v / 90) : 0;
                  return <span key={d} title={v ? `${v} min` : undefined} className={`aspect-square rounded-lg grid place-items-center text-xs ${d === today ? "ring-1 ring-white/50" : ""}`}
                    style={{ background: v ? `rgba(242,223,174,${a})` : "rgba(255,255,255,.04)", color: a > .6 ? "#120f08" : undefined }}>{i + 1}</span>;
                })}
              </div>
            </Card>
            <StudyTab today={today} studies={st} />
          </div>}
      <div className="mt-8"><Verse area="espiritual" /></div>
    </div>
  );
}
