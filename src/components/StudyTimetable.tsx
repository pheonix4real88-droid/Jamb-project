import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Circle, Flag, Loader2 } from "lucide-react";
import { callFunction } from "../lib/api";
import { Badge, Button, Spinner } from "./ui";
import type { Student } from "../lib/types";

export interface TimetableEntry {
  id: string;
  day_number: number;
  subject: "Chemistry" | "Biology" | "Physics" | "English/Practice";
  topic: string;
  notes: string | null;
}

export interface TimetableCompletion {
  entry_id: string;
  subject: string;
  topic: string;
  day_number: number;
  completed_at: string;
}

export const TIMETABLE_SUBJECTS = ["Chemistry", "Biology", "Physics", "English/Practice"] as const;
const SUBJECT_STYLES: Record<string, { chip: string; bar: string; dot: string }> = {
  Chemistry: { chip: "bg-emerald-500/15 text-emerald-200 border-emerald-400/40", bar: "bg-emerald-400", dot: "bg-emerald-400" },
  Biology: { chip: "bg-sky-500/15 text-sky-200 border-sky-400/40", bar: "bg-sky-400", dot: "bg-sky-400" },
  Physics: { chip: "bg-red-500/15 text-red-200 border-red-400/40", bar: "bg-red-400", dot: "bg-red-400" },
  "English/Practice": { chip: "bg-amber-500/15 text-amber-200 border-amber-400/40", bar: "bg-amber-400", dot: "bg-amber-400" },
};

interface TtMeResponse {
  entries: TimetableEntry[];
  completions: TimetableCompletion[];
}

/** Full-screen 85-day Medical Science study timetable for one student. */
export function StudyTimetable({ student, onBack }: { student: Student; onBack: () => void }) {
  const [data, setData] = useState<TtMeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeSubject, setActiveSubject] = useState<(typeof TIMETABLE_SUBJECTS)[number]>("Chemistry");
  const [dayCursor, setDayCursor] = useState(1);
  const [pending, setPending] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const session = await (await import("../lib/supabaseClient")).supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      const res = await callFunction<TtMeResponse>("student_exam_api", "tt_me", {}, token);
      setData(res);
      setLoadError(null);
    } catch {
      setLoadError("Could not load your timetable. Check your connection and try again.");
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const completedByEntry = useMemo(() => {
    const map = new Map<string, TimetableCompletion>();
    for (const c of data?.completions ?? []) map.set(c.entry_id, c);
    return map;
  }, [data]);

  const subjectProgress = useMemo(() => {
    const counts: Record<string, { done: number; total: number }> = {};
    for (const s of TIMETABLE_SUBJECTS) counts[s] = { done: 0, total: 0 };
    for (const e of data?.entries ?? []) {
      counts[e.subject].total++;
      if (completedByEntry.has(e.id)) counts[e.subject].done++;
    }
    return counts;
  }, [data, completedByEntry]);

  const overall = useMemo(() => {
    const done = data?.completions.length ?? 0;
    const total = data?.entries.length ?? 0;
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  }, [data]);

  const maxDay = useMemo(() => Math.max(1, ...(data?.entries ?? []).map((e) => e.day_number)), [data]);
  const days = useMemo(() => Array.from({ length: maxDay }, (_, i) => i + 1), [maxDay]);

  const toggle = async (entry: TimetableEntry, done: boolean) => {
    setPending(entry.id);
    try {
      const session = await (await import("../lib/supabaseClient")).supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      await callFunction("student_exam_api", done ? "tt_untick" : "tt_tick", { entry_id: entry.id }, token);
      setData((cur) => cur ? {
        entries: cur.entries,
        completions: done
          ? cur.completions.filter((c) => c.entry_id !== entry.id)
          : [...cur.completions, { entry_id: entry.id, subject: entry.subject, topic: entry.topic, day_number: entry.day_number, completed_at: new Date().toISOString() }],
      } : cur);
    } catch {
      setLoadError("Could not save that. Check your connection and try again.");
    }
    setPending(null);
  };

  const dayEntries = useMemo(
    () => (data?.entries ?? []).filter((e) => e.day_number === dayCursor && e.subject === activeSubject),
    [data, dayCursor, activeSubject]
  );
  const dayAll = useMemo(() => (data?.entries ?? []).filter((e) => e.day_number === dayCursor), [data, dayCursor]);

  const style = (subject: string) => SUBJECT_STYLES[subject] ?? SUBJECT_STYLES.Chemistry;

  if (loading) return <div className="min-h-screen bg-ink flex items-center justify-center"><Spinner /></div>;

  return (
    <div className="min-h-screen bg-ink">
      <header className="bg-ink-900/85 backdrop-blur border-b border-gold-500/20 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg btn-gold flex items-center justify-center"><CalendarDays className="w-5 h-5" /></div>
            <div>
              <p className="font-bold text-white leading-tight">Medical Science Study Timetable</p>
              <p className="text-xs text-slate-400">85 days · Chemistry · Biology · Physics · English/Practice</p>
            </div>
          </div>
          <Button variant="secondary" small onClick={onBack}>Back to Dashboard</Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-5 animate-fade-up">
        {loadError && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            <span>{loadError}</span>
            <Button small variant="secondary" onClick={() => { setLoading(true); void load(); }}>Retry</Button>
          </div>
        )}

        {data && data.entries.length === 0 && (
          <div className="card-premium rounded-2xl p-8 text-center">
            <CalendarDays className="w-10 h-10 text-gold-soft mx-auto mb-4" />
            <p className="font-bold text-white">Your timetable is not published yet</p>
            <p className="text-sm text-slate-400 mt-2">Your administrator is preparing the 85-day Medical Science timetable. You will see it here as soon as it is released.</p>
          </div>
        )}

        {data && data.entries.length > 0 && (
          <>
            {/* Overall progress + 85-day countdown */}
            <section className="card-premium rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-300">Overall completion</p>
                  <p className="text-3xl font-black text-white mt-1">{overall.pct}%</p>
                  <p className="text-xs text-slate-400">{overall.done} of {overall.total} topics completed</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-300">85-day countdown</p>
                  <p className="text-3xl font-black text-white mt-1">{Math.max(0, 85 - dayCursor)} <span className="text-base font-semibold text-slate-400">days left</span></p>
                  <p className="text-xs text-slate-400">viewing Day {dayCursor}</p>
                </div>
              </div>
              <div className="mt-4 h-3 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-amber-400 via-gold-300 to-red-400 transition-all" style={{ width: `${overall.pct}%` }} />
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {TIMETABLE_SUBJECTS.map((s) => {
                  const p = subjectProgress[s];
                  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
                  return (
                    <button key={s} onClick={() => setActiveSubject(s)} className={`rounded-xl border px-3 py-2.5 text-left transition ${activeSubject === s ? "border-gold-400/70 bg-gold-500/10" : "border-white/10 bg-white/[0.03] hover:border-gold-400/40"}`}>
                      <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style(s).chip}`}>{s}</span>
                      <p className="mt-1.5 text-sm font-bold text-white">{p.done}/{p.total}</p>
                      <div className="mt-1 h-1.5 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${style(s).bar} transition-all`} style={{ width: `${pct}%` }} /></div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Day navigation */}
            <section className="card-premium rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <button onClick={() => setDayCursor((d) => Math.max(1, d - 1))} className="p-2 rounded-lg text-slate-300 hover:bg-white/10 disabled:opacity-30" disabled={dayCursor <= 1}><ChevronLeft className="w-5 h-5" /></button>
                <p className="text-sm font-bold text-white">Day <span className="text-gold-300">{dayCursor}</span> of {maxDay}</p>
                <button onClick={() => setDayCursor((d) => Math.min(maxDay, d + 1))} className="p-2 rounded-lg text-slate-300 hover:bg-white/10 disabled:opacity-30" disabled={dayCursor >= maxDay}><ChevronRight className="w-5 h-5" /></button>
              </div>
              <div className="mt-3 grid grid-cols-8 gap-1.5 sm:grid-cols-12">
                {days.map((d) => {
                  const dayDone = dayAll.length > 0 && (data?.entries ?? []).filter((e) => e.day_number === d).every((e) => completedByEntry.has(e.id));
                  return (
                    <button key={d} onClick={() => setDayCursor(d)} className={`h-8 rounded-lg text-xs font-bold transition ${d === dayCursor ? "btn-gold" : dayDone ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40" : "bg-white/[0.05] text-slate-300 hover:bg-white/10"}`}>{d}</button>
                  );
                })}
              </div>
            </section>

            {/* Topics for the selected day + subject */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white">Day {dayCursor} · <span className="text-gold-300">{activeSubject}</span></h3>
                <Badge>{dayEntries.filter((e) => completedByEntry.has(e.id)).length}/{dayEntries.length} done</Badge>
              </div>
              {dayEntries.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-6 text-center text-sm text-slate-400">No {activeSubject} topic scheduled for Day {dayCursor}.</p>
              ) : (
                dayEntries.map((entry) => {
                  const done = completedByEntry.has(entry.id);
                  return (
                    <div key={entry.id} className={`card-premium rounded-xl p-4 transition ${done ? "border-emerald-400/40" : ""}`}>
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => toggle(entry, done)}
                          disabled={pending === entry.id}
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${done ? "border-emerald-400 bg-emerald-500/20 text-emerald-300" : "border-gold-400/50 text-transparent hover:border-gold-300"} ${pending === entry.id ? "opacity-60" : ""}`}
                          aria-label={done ? "Mark as not completed" : "Mark as completed"}
                        >
                          {pending === entry.id ? <Loader2 className="h-4 w-4 animate-spin text-gold-300" /> : done ? <Check className="h-4 w-4" /> : <Circle className="h-3 w-3" />}
                        </button>
                        <div className="min-w-0">
                          <p className={`font-semibold leading-snug ${done ? "text-emerald-200 line-through" : "text-white"}`}>{entry.topic}</p>
                          <p className="mt-1 text-xs text-slate-400">
                            {done ? `Completed ${new Date(completedByEntry.get(entry.id)!.completed_at).toLocaleString()}` : "Pending"}
                          </p>
                          {entry.notes && <p className="mt-1.5 flex items-center gap-1 text-xs text-amber-300"><Flag className="h-3 w-3" /> {entry.notes}</p>}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
