import { useEffect, useState } from "react";
import {
  Activity, BookOpen, CalendarDays, CheckCircle2, ChevronRight, Clock, Flame, RefreshCw,
  Sparkles, Target, Timer, TrendingUp, Trophy, XCircle,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { callFunction } from "../lib/api";
import { Avatar } from "./StudentSettings";
import { Badge, Button, Spinner } from "./ui";
import { CATEGORY_LABELS, CATEGORY_SUBJECTS, type Student, type Mock, type StudentAttempt } from "../lib/types";

interface MeResponse {
  student: Student;
  attempts: StudentAttempt[];
}

export type LoungeTab = "lounge" | "daily" | "challenges" | "revision" | "performance" | "bookmarks";

interface LoungeData {
  challenges: Array<{ id: string; title: string; kind: string; subject: string; topic: string | null; end_date: string | null; attempted: boolean }>;
  recent_tests: Array<{ id: string; title: string; subject: string; topic: string | null; created_at: string }>;
  bookmark_count: number;
  practice_completed: number;
  practice_avg: number | null;
}

interface PerfData {
  practice_completed: number;
  practice_avg: number | null;
  challenge_completed: number;
  weak_topics: Array<{ subject: string; topic: string; accuracy: number }>;
  recent_activity: Array<{ kind: string; title: string; at: string; percentage: number | null }>;
}

interface DailyQ {
  id: string; subject: string; question_text: string;
  option_a: string; option_b: string; option_c: string; option_d: string;
}
interface DailyResp { selected_option: string; is_correct: boolean }

async function callStudent<T>(route: string, body: Record<string, unknown> = {}): Promise<T> {
  const session = await supabase.auth.getSession();
  const token = session.data.session?.access_token;
  if (!token) throw new Error("Not signed in");
  return callFunction<T>("student_exam_api", route, body, token);
}

interface DashboardProps {
  student: Student;
  attempts: StudentAttempt[];
  mocks: Mock[];
  onGoLounge: (tab?: LoungeTab) => void;
  onGoPractice: () => void;
  onGoConnect: () => void;
  onGoStart: () => void;
}

export function StudentDashboard({ student, attempts, mocks, onGoLounge, onGoPractice, onGoConnect, onGoStart }: DashboardProps) {
  const [perf, setPerf] = useState<PerfData | null>(null);
  const [lounge, setLounge] = useState<LoungeData | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [p, l] = await Promise.all([
          callStudent<PerfData>("performance_overview"),
          callStudent<LoungeData>("lounge_overview"),
        ]);
        if (live) { setPerf(p); setLounge(l); }
      } catch {
        // stat panels simply stay in their empty state
      }
    })();
    return () => { live = false; };
  }, []);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const completed = attempts.filter((a) => a.status !== "in_progress").length;
  const progressPct = mocks.length ? Math.round((completed / mocks.length) * 100) : 0;

  return (
    <div className="space-y-7 animate-fade-up">
      {/* Row 1 — welcome hero */}
      <section className="relative overflow-hidden rounded-2xl border border-gold-500/40 p-6 sm:p-8 bg-gradient-to-br from-[#24170a] via-[#11131d] to-[#3b0c13] shadow-[0_0_45px_rgba(212,169,52,0.15)]">
        <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-gold-400/25 blur-3xl" />
        <div className="absolute -left-12 -bottom-20 h-48 w-48 rounded-full bg-red-500/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <Avatar student={student} size={88} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold uppercase tracking-[0.22em] text-gold-300 flex items-center gap-2"><Sparkles className="h-4 w-4" /> {greeting}</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-black text-white truncate">{student.full_name}</h2>
            <p className="mt-1 text-sm text-slate-300">{CATEGORY_LABELS[student.category]} • {CATEGORY_SUBJECTS[student.category].join(", ")}</p>
            <p className="mt-3 max-w-xl text-sm text-slate-300 italic">"The exam room rewards the prepared. Every question you practise today is a mark you keep tomorrow."</p>
          </div>
          <div className="flex flex-col items-stretch gap-3 sm:min-w-[220px]">
            <Button onClick={onGoStart}><span className="inline-flex items-center gap-2"><Flame className="h-4 w-4" /> Take a Mock Exam</span></Button>
            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span>Mock progress</span><span className="text-gold-soft font-semibold">{completed}/{mocks.length}</span>
              </div>
              <div className="h-2.5 rounded-full bg-white/10 overflow-hidden border border-gold-500/20">
                <div className="h-full rounded-full bg-gradient-to-r from-gold-300 via-gold-500 to-red-500 shadow-[0_0_12px_rgba(243,212,124,0.6)] transition-all" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Row 2 — stat cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Practice Tests Completed" value={perf?.practice_completed ?? 0} icon={<BookOpen className="h-5 w-5" />} tone="gold" />
        <StatTile label="Challenges Joined" value={perf?.challenge_completed ?? 0} icon={<Trophy className="h-5 w-5" />} tone="red" />
        <StatTile label="Average Practice Score" value={perf?.practice_avg != null ? `${perf.practice_avg}%` : "—"} icon={<Target className="h-5 w-5" />} tone="blue" />
        <StatTile label="Weak Topics Requiring Attention" value={perf?.weak_topics.length ?? 0} icon={<AlertIcon />} tone="amber" />
      </div>

      {/* Row 3 — Today's Question + Upcoming Challenges */}
      <div className="grid gap-5 lg:grid-cols-2">
        <TodaysQuestionCard onGoDaily={() => onGoLounge("daily")} />
        <section className="card-premium p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="flex items-center gap-2 text-lg font-bold text-white"><Trophy className="h-5 w-5 text-gold-300" /> Upcoming Challenges</p>
            <Button variant="secondary" small onClick={() => onGoLounge("challenges")}>Open</Button>
          </div>
          {!lounge ? <Spinner /> : (lounge.challenges ?? []).length === 0 ? (
            <p className="text-sm text-slate-400">No challenges are open right now. New ones from your teacher appear here.</p>
          ) : (
            <div className="space-y-2">
              {lounge.challenges.slice(0, 4).map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{c.title}</p>
                    <p className="text-xs text-slate-400">{c.kind === "weekly" ? "Weekly" : "Daily"} • {c.subject}{c.topic ? ` — ${c.topic}` : ""}</p>
                  </div>
                  {c.attempted
                    ? <Badge tone="green">Joined</Badge>
                    : <Button small onClick={() => onGoLounge("challenges")}>Join</Button>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 4 — Recommended Revision + Recent Activity */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card-premium p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="flex items-center gap-2 text-lg font-bold text-white"><RefreshCw className="h-5 w-5 text-gold-300" /> Recommended Revision</p>
            <Button variant="secondary" small onClick={() => onGoLounge("revision")}>Revise</Button>
          </div>
          {!perf ? <Spinner /> : perf.weak_topics.length === 0 ? (
            <p className="text-sm text-slate-400">No weak topics yet. Take more practice tests and your revision plan will build itself.</p>
          ) : (
            <div className="space-y-2">
              {perf.weak_topics.slice(0, 4).map((t, i) => (
                <button key={`${t.subject}-${t.topic}-${i}`} onClick={() => onGoLounge("revision")} className="w-full flex items-center justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-left transition hover:border-red-400/60">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{t.topic || "General"}</p>
                    <p className="text-xs text-slate-400">{t.subject}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone="red">{t.accuracy}%</Badge>
                    <ChevronRight className="h-4 w-4 text-slate-500" />
                  </div>
                </button>
              ))}
            </div>
          )}
          {lounge && (lounge.recent_tests ?? []).length > 0 && (
            <div className="mt-4 border-t border-gold-500/15 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-500/80 mb-2">Recent practice tests</p>
              <div className="space-y-1.5">
                {lounge.recent_tests.slice(0, 3).map((t) => (
                  <p key={t.id} className="text-sm text-slate-300 truncate"><span className="text-white">{t.title}</span> — {t.subject}{t.topic ? `, ${t.topic}` : ""}</p>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="card-premium p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="flex items-center gap-2 text-lg font-bold text-white"><Activity className="h-5 w-5 text-gold-300" /> Recent Activity</p>
            <Button variant="secondary" small onClick={onGoPractice}>Practice Centre</Button>
          </div>
          {!perf ? <Spinner /> : perf.recent_activity.length === 0 ? (
            <p className="text-sm text-slate-400">Nothing yet. Your practice tests and challenges will show up here.</p>
          ) : (
            <div className="space-y-2">
              {perf.recent_activity.slice(0, 6).map((a, i) => (
                <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${a.kind === "challenge" ? "bg-red-500/15 text-red-300" : "bg-gold-500/15 text-gold-soft"}`}>
                      {a.kind === "challenge" ? <Trophy className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{a.title}</p>
                      <p className="text-xs text-slate-400">{a.kind === "challenge" ? "Challenge" : "Practice test"} • {new Date(a.at).toLocaleDateString()}</p>
                    </div>
                  </div>
                  {a.percentage != null && <Badge tone="gold">{a.percentage}%</Badge>}
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 border-t border-gold-500/15 pt-4 grid grid-cols-2 gap-2">
            <button onClick={onGoConnect} className="flex items-center justify-between gap-2 rounded-xl border border-gold-500/20 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-gold-400/70 hover:text-gold-200">
              <span className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-gold-300" /> Connect</span>
              <ChevronRight className="h-4 w-4 text-slate-500" />
            </button>
            <button onClick={() => onGoLounge("performance")} className="flex items-center justify-between gap-2 rounded-xl border border-gold-500/20 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-gold-400/70 hover:text-gold-200">
              <span className="inline-flex items-center gap-2"><TrendingUp className="h-4 w-4 text-gold-300" /> Performance</span>
              <ChevronRight className="h-4 w-4 text-slate-500" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

function AlertIcon() {
  return <Clock className="h-5 w-5" />;
}

function StatTile({ label, value, icon, tone }: { label: string; value: number | string; icon: React.ReactNode; tone: "gold" | "red" | "blue" | "amber" }) {
  const tones: Record<string, string> = {
    gold: "from-gold-500/25 text-gold-300",
    red: "from-red-500/25 text-red-300",
    blue: "from-sky-500/25 text-sky-300",
    amber: "from-amber-500/25 text-amber-300",
  };
  return (
    <div className="card-premium p-5">
      <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br ${tones[tone]} to-transparent`}>{icon}</div>
      <p className="text-2xl font-black text-white">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{label}</p>
    </div>
  );
}

function TodaysQuestionCard({ onGoDaily }: { onGoDaily: () => void }) {
  const [question, setQuestion] = useState<DailyQ | null>(null);
  const [response, setResponse] = useState<DailyResp | null>(null);
  const [selected, setSelected] = useState<"A" | "B" | "C" | "D" | null>(null);
  const [revealed, setRevealed] = useState<{ correct_option: string; explanation: string | null; is_correct: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    callStudent<{ question: DailyQ | null; response: DailyResp | null }>("daily_today")
      .then((r) => { if (live) { setQuestion(r.question); setResponse(r.response); setLoaded(true); } })
      .catch(() => { if (live) { setError("Could not load today's question."); setLoaded(true); } });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const submit = async () => {
    if (!selected || !question) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await callStudent<{ is_correct: boolean; correct_option: string; explanation: string | null }>("daily_submit", { question_id: question.id, selected_option: selected });
      setRevealed({ correct_option: res.correct_option, explanation: res.explanation, is_correct: res.is_correct });
      setResponse({ selected_option: selected, is_correct: res.is_correct });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit your answer.");
    }
    setSubmitting(false);
  };

  const answered = !!response;
  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");

  return (
    <section className="card-premium p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-lg font-bold text-white"><CalendarDays className="h-5 w-5 text-gold-300" /> Today's Question</p>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/30 bg-gold-500/10 px-2.5 py-1 text-xs font-semibold text-gold-soft"><Timer className="h-3.5 w-3.5" /> {mm}:{ss}</span>
      </div>
      {!loaded ? <Spinner /> : !question ? (
        <div className="text-sm text-slate-400">
          <p>No question today. Check back tomorrow.</p>
          <Button variant="secondary" small className="mt-3" onClick={onGoDaily}>Open daily history</Button>
        </div>
      ) : (
        <div>
          <div className="mb-3"><Badge tone="gold">{question.subject}</Badge></div>
          <p className="text-white leading-relaxed mb-4">{question.question_text}</p>
          <div className="space-y-2.5">
            {(["A", "B", "C", "D"] as const).map((letter) => {
              const chosen = answered ? response!.selected_option === letter : selected === letter;
              const isCorrect = revealed?.correct_option === letter;
              return (
                <button
                  key={letter}
                  disabled={answered || submitting}
                  onClick={() => setSelected(letter)}
                  className={`w-full text-left px-4 py-3 rounded-xl border-2 transition flex items-center gap-3 ${
                    isCorrect ? "border-emerald-500 bg-emerald-500/10"
                    : chosen && answered ? "border-red-500 bg-red-500/10"
                    : chosen ? "border-gold-500 bg-gold-500/10"
                    : "border-white/10 bg-white/[0.03] hover:border-gold-500/40"
                  }`}
                >
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${chosen ? "btn-gold" : "bg-white/10 text-slate-300"}`}>{letter}</span>
                  <span className="text-slate-100 text-sm flex-1">{question[`option_${letter.toLowerCase()}` as "option_a"]}</span>
                  {isCorrect && <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />}
                  {chosen && answered && !isCorrect && <XCircle className="h-5 w-5 text-red-400 shrink-0" />}
                </button>
              );
            })}
          </div>
          {answered ? (
            <div className="mt-4 rounded-xl bg-white/[0.04] border border-gold-500/15 p-4">
              <p className={`text-sm font-semibold ${revealed?.is_correct ? "text-emerald-300" : "text-red-300"}`}>
                {revealed?.is_correct ? "Correct!" : "Not quite — the correct answer is marked."}
              </p>
              {revealed?.explanation && <p className="text-sm text-slate-300 mt-2">Explanation: {revealed.explanation}</p>}
              <p className="text-xs text-slate-500 mt-2">One attempt per daily question. Full history in the Student Lounge.</p>
            </div>
          ) : (
            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-xs text-slate-500">You get one attempt. The explanation appears after you submit.</p>
              <Button small disabled={!selected || submitting} onClick={submit}>{submitting ? "Submitting..." : "Submit Answer"}</Button>
            </div>
          )}
          {error && <p className="text-xs text-red-300 mt-2">{error}</p>}
        </div>
      )}
    </section>
  );
}
