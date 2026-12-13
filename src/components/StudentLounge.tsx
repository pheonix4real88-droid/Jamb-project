import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Sun, CalendarDays, Trophy, BookOpen, RefreshCw, TrendingUp, Bookmark as BookmarkIcon, CheckCircle2, XCircle,
  ChevronLeft, ChevronRight, Clock, Sparkles, BarChart3, Target, History, Award,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { callFunction } from "../lib/api";
import { Badge, Button, EmptyState, Spinner, StatCard } from "./ui";

type Tab = "lounge" | "daily" | "challenges" | "revision" | "performance" | "bookmarks";

const TABS: Array<{ id: Tab; label: string; icon: typeof Sun }> = [
  { id: "lounge", label: "Lounge", icon: Sun },
  { id: "daily", label: "Question of the Day", icon: CalendarDays },
  { id: "challenges", label: "Challenges", icon: Trophy },
  { id: "revision", label: "Revision Centre", icon: RefreshCw },
  { id: "performance", label: "Performance", icon: TrendingUp },
  { id: "bookmarks", label: "Bookmarks", icon: BookmarkIcon },
];

async function callStudent<T>(route: string, body: Record<string, unknown> = {}): Promise<T> {
  const session = await supabase.auth.getSession();
  const token = session.data.session?.access_token;
  if (!token) throw new Error("Not signed in");
  return callFunction<T>("student_exam_api", route, body, token);
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function StudentLounge({ identityName, initialTab }: { identityName: string; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab ?? "lounge");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm transition border ${
              tab === t.id
                ? "bg-gold-500/15 text-gold-soft border-gold-500/50 font-semibold"
                : "bg-white/[0.03] text-slate-400 border-white/10 hover:text-white hover:border-gold-500/30"
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "lounge" && <LoungeHome identityName={identityName} onGo={setTab} />}
      {tab === "daily" && <DailyQuestionTab />}
      {tab === "challenges" && <ChallengesTab />}
      {tab === "revision" && <RevisionTab />}
      {tab === "performance" && <PerformanceTab />}
      {tab === "bookmarks" && <BookmarksTab />}
    </div>
  );
}

interface LoungeData {
  daily: { id: string; subject: string; question_text: string; appear_on: string; responded: boolean; was_correct: boolean | null } | null;
  challenges: Array<{ id: string; title: string; kind: string; subject: string; topic: string | null; end_date: string | null; attempted: boolean }>;
  recent_tests: Array<{ id: string; title: string; subject: string; topic: string | null }>;
  announcements: Array<{ id: string; title: string; body: string; kind: string; created_at: string }>;
  bookmark_count: number;
  practice_completed: number;
  practice_avg: number | null;
}

function LoungeHome({ identityName, onGo }: { identityName: string; onGo: (t: Tab) => void }) {
  const [data, setData] = useState<LoungeData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    const pull = () => callStudent<LoungeData>("lounge_overview")
      .then((r) => { if (live) { setData(r); setError(null); } })
      .catch(() => { if (live) setError("Could not load your lounge. Check your connection and try again."); });
    pull();
    const t = setInterval(pull, 60_000);
    return () => { live = false; clearInterval(t); };
  }, []);

  if (error && !data) return <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>;
  if (!data) return <Spinner />;

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-6">
      <div className="card-premium p-6">
        <p className="text-sm text-slate-400 flex items-center gap-2"><Sparkles className="w-4 h-4 text-gold-soft" /> {greeting}, {identityName.split(" ")[0]}</p>
        <h2 className="text-xl font-bold text-white mt-1">Welcome to your Student Lounge</h2>
        <p className="text-sm text-slate-300 mt-2">
          Sharpen your skills every day: answer the daily question, take on a challenge, and revise your weak topics.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Today's question" value={data.daily ? (data.daily.responded ? "Answered" : "Waiting for you") : "None today"} icon={<CalendarDays className="w-5 h-5" />} />
        <StatCard label="Practice completed" value={data.practice_completed} icon={<BookOpen className="w-5 h-5" />} tone="green" />
        <StatCard label="Average practice score" value={data.practice_avg !== null ? `${data.practice_avg}%` : "—"} icon={<Target className="w-5 h-5" />} tone="blue" />
        <StatCard label="Saved bookmarks" value={data.bookmark_count} icon={<BookmarkIcon className="w-5 h-5" />} tone="amber" />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card-premium p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="font-semibold text-white flex items-center gap-2"><CalendarDays className="w-4 h-4 text-gold-soft" /> Today's Question</p>
            {data.daily && <Button variant="secondary" small onClick={() => onGo("daily")}>Open</Button>}
          </div>
          {data.daily ? (
            <div>
              <p className="text-sm text-white">{data.daily.question_text}</p>
              <p className="text-xs text-slate-400 mt-2">{data.daily.subject} · {data.daily.responded ? (data.daily.was_correct ? "You got it correct" : "Answered — review it in the daily tab") : "Not answered yet"}</p>
            </div>
          ) : (
            <p className="text-sm text-slate-400">No question today. Check back tomorrow.</p>
          )}
        </div>

        <div className="card-premium p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="font-semibold text-white flex items-center gap-2"><Trophy className="w-4 h-4 text-gold-soft" /> Active Challenges</p>
            {data.challenges.length > 0 && <Button variant="secondary" small onClick={() => onGo("challenges")}>Open</Button>}
          </div>
          {data.challenges.length === 0 ? (
            <p className="text-sm text-slate-400">No challenges are open right now.</p>
          ) : (
            <div className="space-y-2">
              {data.challenges.slice(0, 3).map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm text-white truncate">{c.title}</p>
                    <p className="text-xs text-slate-400">{c.kind === "weekly" ? "Weekly" : "Daily"} · {c.subject}</p>
                  </div>
                  {c.attempted ? <Badge tone="green">Joined</Badge> : <Badge tone="gold">New</Badge>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-premium p-5">
          <div className="flex items-center justify-between mb-3">
            <p className="font-semibold text-white flex items-center gap-2"><RefreshCw className="w-4 h-4 text-gold-soft" /> Recent Practice Tests</p>
            <Button variant="secondary" small onClick={() => onGo("revision")}>Revise</Button>
          </div>
          {data.recent_tests.length === 0 ? (
            <p className="text-sm text-slate-400">No practice tests published yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recent_tests.map((t) => (
                <p key={t.id} className="text-sm text-slate-300">
                  <span className="text-white">{t.title}</span> — {t.subject}{t.topic ? `, ${t.topic}` : ""}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="card-premium p-5">
          <p className="font-semibold text-white flex items-center gap-2 mb-3"><History className="w-4 h-4 text-gold-soft" /> Latest Updates</p>
          {data.announcements.length === 0 ? (
            <p className="text-sm text-slate-400">Nothing new. Announcements from your teacher appear here.</p>
          ) : (
            <div className="space-y-2">
              {data.announcements.map((n) => (
                <div key={n.id} className="rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2">
                  <p className="text-sm text-white">{n.title}</p>
                  <p className="text-xs text-slate-400 line-clamp-2">{n.body}</p>
                  <p className="text-[11px] text-slate-500 mt-1">{new Date(n.created_at).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface DailyHistoryRow {
  id: string; selected_option: string; is_correct: boolean; created_at: string;
  daily_questions: { subject: string; question_text: string; correct_option: string; explanation: string | null; appear_on: string };
}

export function DailyQuestionTab() {
  const [question, setQuestion] = useState<{
    id: string; subject: string; question_text: string; appear_on: string;
    option_a: string; option_b: string; option_c: string; option_d: string;
    correct_option: string | null; explanation: string | null;
  } | null>(null);
  const [response, setResponse] = useState<{ selected_option: string; is_correct: boolean; created_at: string } | null>(null);
  const [selected, setSelected] = useState<"A" | "B" | "C" | "D" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<DailyHistoryRow[] | null>(null);
  const [totals, setTotals] = useState<{ total: number; correct: number; accuracy: number | null } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await callStudent<{ question: typeof question; response: typeof response }>("daily_today");
      setQuestion(res.question);
      setResponse(res.response);
      const hist = await callStudent<{ history: DailyHistoryRow[]; total: number; correct: number; accuracy: number | null }>("daily_history");
      setHistory(hist.history ?? []);
      setTotals({ total: hist.total, correct: hist.correct, accuracy: hist.accuracy });
    } catch {
      setError("Could not load today's question.");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const submit = async () => {
    if (!selected || !question) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await callStudent<{ ok: boolean; is_correct: boolean; correct_option: string; explanation: string | null }>(
        "daily_submit", { question_id: question.id, selected_option: selected }
      );
      // the server confirms correctness and reveals the explanation only after this call
      setQuestion((q) => (q ? { ...q, correct_option: res.correct_option, explanation: res.explanation } : q));
      setResponse({ selected_option: selected, is_correct: res.is_correct, created_at: new Date().toISOString() });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit your answer.");
    }
    setSubmitting(false);
  };

  const answered = !!response;
  const correctOption = question?.correct_option ?? null;

  return (
    <div className="space-y-5">
      {error && <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>}

      {question === null && !error ? <Spinner /> : question === null ? (
        <EmptyState title="No question today" message="Your teacher has not posted a question for today. Check back tomorrow." />
      ) : (
        <div className="card-premium p-6">
          <div className="flex items-center gap-2 mb-3">
            <Badge tone="gold">{question.subject}</Badge>
            <Badge tone="slate">{question.appear_on}</Badge>
          </div>
          <p className="text-lg text-white leading-relaxed mb-5">{question.question_text}</p>
          <div className="space-y-3">
            {(["A", "B", "C", "D"] as const).map((letter) => {
              const isChosen = answered ? response!.selected_option === letter : selected === letter;
              const isCorrect = answered && correctOption === letter;
              return (
                <button
                  key={letter}
                  disabled={answered || submitting}
                  onClick={() => setSelected(letter)}
                  className={`w-full text-left px-4 py-3.5 rounded-lg border-2 transition flex items-start gap-3 ${
                    isCorrect ? "border-emerald-500 bg-emerald-500/10"
                    : isChosen && answered ? "border-red-500 bg-red-500/10"
                    : isChosen ? "border-gold-500 bg-gold-500/10"
                    : "border-white/10 hover:border-gold-500/40 bg-white/[0.03]"
                  } ${answered ? "cursor-default" : ""}`}
                >
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${isChosen ? "btn-gold" : "bg-white/10 text-slate-300"}`}>{letter}</span>
                  <span className="text-slate-100 pt-1 flex-1">{question[`option_${letter.toLowerCase()}` as "option_a"]}</span>
                  {isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                  {isChosen && answered && !isCorrect && <XCircle className="w-5 h-5 text-red-400" />}
                </button>
              );
            })}
          </div>
          {answered ? (
            <div className="mt-5 rounded-lg bg-white/[0.04] border border-gold-500/15 p-4">
              <p className={`text-sm font-semibold ${response!.is_correct ? "text-emerald-300" : "text-red-300"}`}>
                {response!.is_correct ? "Correct!" : "Not quite — the correct answer is marked."}
              </p>
              {question.explanation && <p className="text-sm text-slate-300 mt-2">Explanation: {question.explanation}</p>}
              <p className="text-xs text-slate-500 mt-2">You get one attempt per daily question. Your answer is locked in.</p>
            </div>
          ) : (
            <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-500">You can answer only once. The explanation appears right after you submit.</p>
              <Button disabled={!selected || submitting} onClick={submit}>{submitting ? "Submitting..." : "Submit Answer"}</Button>
            </div>
          )}
        </div>
      )}

      {totals && totals.total > 0 && (
        <div className="card-premium p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="font-semibold text-white flex items-center gap-2"><History className="w-4 h-4 text-gold-soft" /> Your History</p>
            <Badge tone="gold">{totals.correct}/{totals.total} correct ({totals.accuracy}%)</Badge>
          </div>
          <div className="space-y-3">
            {(history ?? []).slice(0, 15).map((h) => (
              <div key={h.id} className="rounded-lg bg-white/[0.04] border border-white/10 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm text-white">{h.daily_questions.question_text}</p>
                  {h.is_correct ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 shrink-0" />}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  You chose {h.selected_option} · correct was {h.daily_questions.correct_option} · {h.daily_questions.appear_on}
                </p>
                {h.daily_questions.explanation && <p className="text-xs text-gold-soft mt-1">{h.daily_questions.explanation}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface ChallengeRow {
  id: string; title: string; kind: string; subject: string; topic: string | null; instructions: string | null;
  start_date: string | null; end_date: string | null;
  attempt: { id: string; submitted_at: string | null; percentage: number | null; correct_count: number | null; total_questions: number | null } | null;
}

interface RunnerQ {
  id: string; number: number; question_text: string; options: { A: string; B: string; C: string; D: string }; selected: string | null;
}

function ChallengesTab() {
  const [challenges, setChallenges] = useState<ChallengeRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [screen, setScreen] = useState<
    { kind: "list" } | { kind: "runner"; attemptId: string; questions: RunnerQ[] } | { kind: "result"; attemptId: string }
  >({ kind: "list" });

  const load = useCallback(async () => {
    try {
      const res = await callStudent<{ challenges: ChallengeRow[] }>("list_challenges");
      setChallenges(res.challenges ?? []);
    } catch {
      setError("Could not load challenges.");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const join = async (c: ChallengeRow) => {
    setError(null);
    try {
      const res = await callStudent<{ attempt_id: string; questions: RunnerQ[] }>("start_challenge", { challenge_id: c.id });
      setScreen({ kind: "runner", attemptId: res.attempt_id, questions: res.questions });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not join the challenge");
    }
  };

  if (screen.kind === "runner") {
    return (
      <ChallengeRunner
        attemptId={screen.attemptId}
        questions={screen.questions}
        onDone={() => setScreen({ kind: "result", attemptId: screen.attemptId })}
        onBack={() => { setScreen({ kind: "list" }); load(); }}
      />
    );
  }

  if (screen.kind === "result") {
    return <ChallengeResult attemptId={screen.attemptId} onBack={() => { setScreen({ kind: "list" }); load(); }} />;
  }

  return (
    <div className="space-y-5">
      {error && <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>}
      {challenges === null && !error ? <Spinner /> : (challenges ?? []).length === 0 ? (
        <EmptyState title="No challenges open" message="When your teacher publishes a daily or weekly challenge, it appears here." />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {(challenges ?? []).map((c) => (
            <div key={c.id} className="card-premium p-5 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="font-semibold text-white">{c.title}</h3>
                <Badge tone={c.kind === "weekly" ? "red" : "gold"}>{c.kind === "weekly" ? "Weekly" : "Daily"}</Badge>
              </div>
              <p className="text-sm text-slate-400">{c.subject}{c.topic ? ` — ${c.topic}` : ""}</p>
              {c.instructions && <p className="text-xs text-slate-400 mt-1 line-clamp-2">{c.instructions}</p>}
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {c.start_date ? `Opens ${fmtDate(c.start_date)}` : "Open now"}
                {c.end_date ? ` · closes ${fmtDate(c.end_date)}` : ""}
              </p>
              <div className="mt-auto pt-3 flex items-center gap-2">
                {c.attempt?.submitted_at ? (
                  <>
                    <Badge tone="green">Completed</Badge>
                    <Button variant="secondary" small onClick={() => setScreen({ kind: "result", attemptId: c.attempt!.id })}>View Result</Button>
                  </>
                ) : c.attempt ? (
                  <Button small onClick={() => join(c)}>Resume Challenge</Button>
                ) : (
                  <Button small onClick={() => join(c)}>Join Challenge</Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ChallengeRunner({ attemptId, questions, onDone, onBack }: {
  attemptId: string;
  questions: RunnerQ[];
  onDone: () => void;
  onBack: () => void;
}) {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const q of questions) if (q.selected) initial[q.id] = q.selected;
    return initial;
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const choose = (qId: string, letter: "A" | "B" | "C" | "D") => {
    setAnswers((a) => ({ ...a, [qId]: letter }));
    callStudent("save_challenge_answer", { attempt_id: attemptId, question_id: qId, selected_option: letter }).catch(() => {});
  };

  const doSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await callStudent("submit_challenge", { attempt_id: attemptId });
      onDone();
    } catch {
      setError("Could not submit. Check your connection and try again.");
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const q = questions[current];
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-white">Challenge</p>
          <p className="text-xs text-slate-400">{answeredCount} of {questions.length} answered</p>
        </div>
        <Button variant="secondary" small onClick={() => setConfirmOpen(true)}>Submit Challenge</Button>
      </div>

      {error && <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>}

      {q && (
        <div className="card-premium p-6">
          <p className="text-sm text-slate-400 mb-3">Question {current + 1} of {questions.length}</p>
          <p className="text-lg text-white leading-relaxed mb-5">{q.question_text}</p>
          <div className="space-y-3">
            {(["A", "B", "C", "D"] as const).map((letter) => (
              <button
                key={letter}
                onClick={() => choose(q.id, letter)}
                className={`w-full text-left px-4 py-3.5 rounded-lg border-2 transition flex items-start gap-3 ${
                  answers[q.id] === letter ? "border-gold-500 bg-gold-500/10" : "border-white/10 hover:border-gold-500/40 bg-white/[0.03]"
                }`}
              >
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${answers[q.id] === letter ? "btn-gold" : "bg-white/10 text-slate-300"}`}>{letter}</span>
                <span className="text-slate-100 pt-1">{q.options[letter]}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between mt-8 pt-5 border-t border-gold-500/15">
            <Button variant="secondary" onClick={() => setCurrent((c) => Math.max(0, c - 1))} disabled={current === 0}>
              <ChevronLeft className="w-4 h-4" /> Previous
            </Button>
            {current < questions.length - 1 ? (
              <Button onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}>Next <ChevronRight className="w-4 h-4 inline ml-1" /></Button>
            ) : (
              <Button onClick={() => setConfirmOpen(true)}>Finish</Button>
            )}
          </div>
        </div>
      )}

      <div className="card-premium p-4">
        <p className="text-xs text-slate-400 mb-2">Navigator</p>
        <div className="flex flex-wrap gap-1.5">
          {questions.map((item, i) => (
            <button
              key={item.id}
              onClick={() => setCurrent(i)}
              className={`w-8 h-8 rounded text-xs font-semibold transition ${
                i === current ? "btn-gold" : answers[item.id] ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-white/5 text-slate-400 border border-white/10"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-panel border border-gold-500/25 rounded-2xl p-6 max-w-md w-full">
            <h3 className="font-semibold text-white mb-2">Submit your challenge?</h3>
            <p className="text-sm text-slate-300 mb-6">
              You answered {answeredCount} of {questions.length} questions. You can complete a challenge only once — this cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Keep Working</Button>
              <Button disabled={submitting} onClick={doSubmit}>{submitting ? "Submitting..." : "Submit Now"}</Button>
            </div>
          </div>
        </div>
      )}

      <button onClick={onBack} className="text-sm text-slate-400 hover:text-gold-soft">Back to challenges</button>
    </div>
  );
}

interface ReviewQ {
  question_number: number; question_text: string; options: { A: string; B: string; C: string; D: string };
  selected: string | null; correct_option: string; is_correct: boolean; explanation: string | null;
}

function ChallengeResult({ attemptId, onBack }: { attemptId: string; onBack: () => void }) {
  const [result, setResult] = useState<{ correct_count: number | null; total_questions: number | null; percentage: number | null; review: ReviewQ[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await callStudent<{ correct_count: number | null; total_questions: number | null; percentage: number | null; review: ReviewQ[] }>("challenge_result", { attempt_id: attemptId });
        setResult(res);
      } catch {
        setError("Could not load your result.");
      }
    })();
  }, [attemptId]);

  if (error) return <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>;
  if (!result) return <Spinner />;

  return (
    <div className="space-y-5">
      <div className="card-premium p-6 text-center">
        <Award className="w-10 h-10 text-gold-soft mx-auto mb-3" />
        <p className="text-3xl font-bold text-gold-soft">{result.percentage ?? 0}%</p>
        <p className="text-sm text-slate-300 mt-1">{result.correct_count ?? 0} of {result.total_questions ?? 0} correct</p>
        <p className="text-xs text-slate-500 mt-2">Challenge results are for learning only — they never affect your official mock scores or rankings.</p>
        <div className="mt-4"><Button variant="secondary" small onClick={onBack}>Back to Challenges</Button></div>
      </div>
      <div className="space-y-3">
        {result.review.map((q, i) => (
          <div key={i} className={`card-premium p-4 border-l-4 ${q.is_correct ? "border-l-emerald-500" : "border-l-red-500"}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-white font-medium">{i + 1}. {q.question_text}</p>
              {q.is_correct ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 shrink-0" />}
            </div>
            <div className="grid sm:grid-cols-2 gap-1 text-xs mt-2">
              {(["A", "B", "C", "D"] as const).map((l) => (
                <p key={l} className={
                  l === q.correct_option ? "text-emerald-300 font-medium"
                  : q.selected === l ? "text-red-300"
                  : "text-slate-400"
                }>{l}. {q.options[l]}</p>
              ))}
            </div>
            {q.explanation && <p className="text-xs text-gold-soft mt-2">Explanation: {q.explanation}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

interface RevisionTopic {
  subject: string; topic: string | null; question_count: number; test_ids: string[];
  attempted: number; correct: number; accuracy: number | null;
}

interface RevisionQ {
  id: string; question_text: string;
  option_a: string; option_b: string; option_c: string; option_d: string;
  previous: { selected_option: string; is_correct: boolean } | null;
}

function RevisionTab() {
  const [topics, setTopics] = useState<RevisionTopic[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [active, setActive] = useState<RevisionTopic | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await callStudent<{ topics: RevisionTopic[] }>("revision_topics");
      setTopics(res.topics ?? []);
    } catch {
      setError("Could not load your revision centre.");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const subjects = useMemo(() => Array.from(new Set((topics ?? []).map((t) => t.subject))), [topics]);
  const filtered = useMemo(() => {
    let list = topics ?? [];
    if (subjectFilter !== "all") list = list.filter((t) => t.subject === subjectFilter);
    return [...list].sort((a, b) => (a.accuracy ?? 999) - (b.accuracy ?? 999));
  }, [topics, subjectFilter]);

  if (error) return <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>;
  if (!topics) return <Spinner />;

  if (active) {
    return <RevisionRunner topic={active} onBack={() => { setActive(null); load(); }} />;
  }

  const totalQs = topics.reduce((s, t) => s + t.question_count, 0);
  const totalAttempted = topics.reduce((s, t) => s + t.attempted, 0);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="Topics available" value={topics.length} icon={<BookOpen className="w-5 h-5" />} />
        <StatCard label="Questions in revision" value={totalQs} icon={<ClipboardIcon />} tone="blue" />
        <StatCard label="Questions attempted" value={totalAttempted} icon={<Target className="w-5 h-5" />} tone="green" />
      </div>

      <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="input-dark w-auto sm:w-auto">
        <option value="all">All subjects</option>
        {subjects.map((s) => <option key={s}>{s}</option>)}
      </select>

      {filtered.length === 0 ? (
        <EmptyState title="Nothing to revise yet" message="When your teacher publishes practice tests, their topics appear here for organised revision." />
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <div key={`${t.subject}-${t.topic ?? "general"}`} className="card-premium p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone="default">{t.subject}</Badge>
                    <p className="font-semibold text-white">{t.topic ?? "General"}</p>
                  </div>
                  <div className="mt-2 h-2 rounded-full bg-white/10 overflow-hidden max-w-xs">
                    <div
                      className={`h-full rounded-full transition-all ${t.accuracy === null ? "bg-slate-600" : t.accuracy >= 75 ? "bg-emerald-500" : t.accuracy >= 60 ? "bg-amber-500" : "bg-red-500"}`}
                      style={{ width: `${t.question_count ? Math.round((t.attempted / t.question_count) * 100) : 0}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5">
                    {t.attempted}/{t.question_count} attempted{t.accuracy !== null ? ` · ${t.correct} correct (${t.accuracy}%)` : " · not attempted yet"}
                  </p>
                </div>
                <Button small onClick={() => setActive(t)}>{t.attempted > 0 ? "Continue Revision" : "Start Revision"}</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ClipboardIcon() {
  return (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  );
}

function RevisionRunner({ topic, onBack }: { topic: RevisionTopic; onBack: () => void }) {
  const [questions, setQuestions] = useState<RevisionQ[] | null>(null);
  const [current, setCurrent] = useState(0);
  const [picked, setPicked] = useState<"A" | "B" | "C" | "D" | null>(null);
  const [verdict, setVerdict] = useState<{ is_correct: boolean; correct_option: string; explanation: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await callStudent<{ questions: RevisionQ[] }>("revision_topic_questions", { test_ids: topic.test_ids });
        setQuestions(res.questions ?? []);
      } catch {
        setError("Could not load revision questions.");
      }
    })();
  }, [topic]);

  if (error) return <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>;
  if (!questions) return <Spinner />;
  if (questions.length === 0) return <EmptyState title="No questions" message="This topic has no questions yet." />;

  const q = questions[current];

  const check = async () => {
    if (!picked || !q) return;
    try {
      const res = await callStudent<{ is_correct: boolean; correct_option: string; explanation: string | null }>(
        "revision_check_answer", { question_id: q.id, selected_option: picked }
      );
      setVerdict(res);
    } catch {
      setError("Could not check your answer.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-white">{topic.topic ?? "General"}</p>
          <p className="text-xs text-slate-400">{topic.subject} · question {current + 1} of {questions.length}</p>
        </div>
        <Button variant="secondary" small onClick={onBack}>Done</Button>
      </div>

      <div className="card-premium p-6">
        <p className="text-lg text-white leading-relaxed mb-5">{q.question_text}</p>
        <div className="space-y-3">
          {(["A", "B", "C", "D"] as const).map((letter) => {
            const isCorrect = verdict && verdict.correct_option === letter;
            const isWrongPick = verdict && picked === letter && !verdict.is_correct;
            return (
              <button
                key={letter}
                disabled={!!verdict}
                onClick={() => setPicked(letter)}
                className={`w-full text-left px-4 py-3.5 rounded-lg border-2 transition flex items-start gap-3 ${
                  isCorrect ? "border-emerald-500 bg-emerald-500/10"
                  : isWrongPick ? "border-red-500 bg-red-500/10"
                  : picked === letter ? "border-gold-500 bg-gold-500/10"
                  : "border-white/10 hover:border-gold-500/40 bg-white/[0.03]"
                } ${verdict ? "cursor-default" : ""}`}
              >
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${picked === letter && !verdict ? "btn-gold" : "bg-white/10 text-slate-300"}`}>{letter}</span>
                <span className="text-slate-100 pt-1 flex-1">{q[`option_${letter.toLowerCase()}` as "option_a"]}</span>
                {isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                {isWrongPick && <XCircle className="w-5 h-5 text-red-400" />}
              </button>
            );
          })}
        </div>

        {q.previous && (
          <p className="text-xs text-slate-400 mt-3">
            Last time you got this {q.previous.is_correct ? "correct" : "wrong"} (you chose {q.previous.selected_option}).
          </p>
        )}

        {!verdict ? (
          <div className="mt-6"><Button disabled={!picked} onClick={check}>{picked ? "Check Answer" : "Pick an answer first"}</Button></div>
        ) : (
          <div className="mt-5 rounded-lg bg-white/[0.04] border border-gold-500/15 p-4 space-y-3">
            <p className={`text-sm font-semibold ${verdict.is_correct ? "text-emerald-300" : "text-red-300"}`}>
              {verdict.is_correct ? "Correct!" : "Not quite — the correct answer is marked."}
            </p>
            {verdict.explanation && <p className="text-sm text-slate-300">Explanation: {verdict.explanation}</p>}
            <div className="flex gap-2">
              <Button
                variant="secondary" small
                disabled={current >= questions.length - 1}
                onClick={() => { setCurrent((c) => Math.min(questions.length - 1, c + 1)); setPicked(null); setVerdict(null); }}
              >
                Next Question <ChevronRight className="w-4 h-4 inline ml-1" />
              </Button>
              <Button
                variant="secondary" small
                disabled={current === 0}
                onClick={() => { setCurrent((c) => Math.max(0, c - 1)); setPicked(null); setVerdict(null); }}
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface BookmarkRow {
  id: string; subject: string | null; topic: string | null; question_id: string;
  practice_questions: { question_text: string; option_a: string; option_b: string; option_c: string; option_d: string; explanation: string | null };
}

function BookmarksTab() {
  const [bookmarks, setBookmarks] = useState<BookmarkRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [topicFilter, setTopicFilter] = useState("all");

  const load = useCallback(async () => {
    try {
      const res = await callStudent<{ bookmarks: BookmarkRow[] }>("list_bookmarks");
      setBookmarks(res.bookmarks ?? []);
    } catch {
      setError("Could not load your bookmarks.");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const subjects = useMemo(() => Array.from(new Set((bookmarks ?? []).map((b) => b.subject ?? ""))), [bookmarks]);
  const filtered = useMemo(() => {
    let list = bookmarks ?? [];
    if (subjectFilter !== "all") list = list.filter((b) => (b.subject ?? "") === subjectFilter);
    if (topicFilter !== "all") list = list.filter((b) => (b.topic ?? "") === topicFilter);
    return list;
  }, [bookmarks, subjectFilter, topicFilter]);

  const remove = async (questionId: string) => {
    setBookmarks((list) => (list ?? []).filter((b) => b.question_id !== questionId));
    try {
      await callStudent("remove_bookmark", { question_id: questionId });
    } catch {
      setError("Could not remove the bookmark.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <select value={subjectFilter} onChange={(e) => { setSubjectFilter(e.target.value); setTopicFilter("all"); }} className="input-dark w-auto">
          <option value="all">All subjects</option>
          {subjects.filter(Boolean).map((s) => <option key={s}>{s}</option>)}
        </select>
        <select value={topicFilter} onChange={(e) => setTopicFilter(e.target.value)} className="input-dark w-auto">
          <option value="all">All topics</option>
          {Array.from(new Set((bookmarks ?? [])
            .filter((b) => subjectFilter === "all" || (b.subject ?? "") === subjectFilter)
            .map((b) => b.topic ?? ""))).filter(Boolean).map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>

      {error && <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>}

      {bookmarks === null && !error ? <Spinner /> : filtered.length === 0 ? (
        <EmptyState title="No bookmarks yet" message="Bookmark questions during revision to build your personal study list." />
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => (
            <div key={b.id} className="card-premium p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    {b.subject && <Badge tone="default">{b.subject}</Badge>}
                    {b.topic && <Badge tone="slate">{b.topic}</Badge>}
                  </div>
                  <p className="text-sm text-white">{b.practice_questions.question_text}</p>
                  {b.practice_questions.explanation && <p className="text-xs text-gold-soft mt-1">{b.practice_questions.explanation}</p>}
                </div>
                <Button variant="secondary" small onClick={() => remove(b.question_id)}>Remove</Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface WeakTopic { topic: string; subject: string; attempted: number; correct: number; accuracy: number }

interface PerformanceData {
  practice: Array<{ title: string; subject: string; percentage: number | null; submitted_at: string }>;
  practice_completed: number;
  practice_avg: number | null;
  daily_total: number; daily_correct: number; daily_accuracy: number | null;
  challenge_completed: number; challenge_avg: number | null;
  subjects: Array<{ subject: string; attempts: number; accuracy: number | null }>;
  strong_topics: WeakTopic[];
  weak_topics: WeakTopic[];
  recent_activity: Array<{ kind: string; title: string; at: string | null; percentage: number | null }>;
}

function PerformanceTab() {
  const [overview, setOverview] = useState<PerformanceData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await callStudent<PerformanceData>("performance_overview");
        setOverview(res);
      } catch {
        setError("Could not load your performance.");
      }
    })();
  }, []);

  if (error) return <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>;
  if (!overview) return <Spinner />;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Practice completed" value={overview.practice_completed} icon={<BookOpen className="w-5 h-5" />} />
        <StatCard label="Average practice score" value={overview.practice_avg !== null ? `${overview.practice_avg}%` : "—"} icon={<Target className="w-5 h-5" />} tone="green" />
        <StatCard label="Daily questions" value={overview.daily_total > 0 ? `${overview.daily_correct}/${overview.daily_total} (${overview.daily_accuracy}%)` : "—"} icon={<CalendarDays className="w-5 h-5" />} tone="blue" />
        <StatCard label="Challenges done" value={overview.challenge_completed > 0 ? `${overview.challenge_completed}${overview.challenge_avg !== null ? ` · ${overview.challenge_avg}%` : ""}` : "—"} icon={<Trophy className="w-5 h-5" />} tone="amber" />
      </div>

      {overview.practice.length > 0 && (
        <div className="card-premium p-5">
          <p className="font-semibold text-white mb-4 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-gold-soft" /> Practice over time</p>
          <div className="space-y-2">
            {overview.practice.map((p, i) => (
              <div key={i} className="flex items-center gap-3">
                <p className="text-xs text-slate-400 w-32 truncate">{p.title}</p>
                <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className={`h-full rounded-full ${(p.percentage ?? 0) >= 75 ? "bg-emerald-500" : (p.percentage ?? 0) >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${p.percentage ?? 0}%` }} />
                </div>
                <p className="text-xs text-slate-300 w-10 text-right">{p.percentage ?? 0}%</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="card-premium p-5">
          <p className="font-semibold text-white mb-3 flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Strong topics (75% and above)</p>
          {overview.strong_topics.length === 0 ? (
            <p className="text-sm text-slate-400">Attempt more questions to reveal your strong topics.</p>
          ) : (
            <div className="space-y-2">
              {overview.strong_topics.map((t) => (
                <div key={`${t.subject}-${t.topic}`} className="flex items-center justify-between rounded-lg bg-emerald-500/5 border border-emerald-500/20 px-3 py-2">
                  <div><p className="text-sm text-white">{t.topic}</p><p className="text-xs text-slate-400">{t.subject}</p></div>
                  <Badge tone="green">{t.accuracy}%</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-premium p-5">
          <p className="font-semibold text-white mb-3 flex items-center gap-2"><XCircle className="w-4 h-4 text-red-400" /> Topics to improve (below 60%)</p>
          {overview.weak_topics.length === 0 ? (
            <p className="text-sm text-slate-400">No weak topics detected. Keep practising!</p>
          ) : (
            <div className="space-y-2">
              {overview.weak_topics.map((t) => (
                <div key={`${t.subject}-${t.topic}`} className="flex items-center justify-between rounded-lg bg-red-500/5 border border-red-500/20 px-3 py-2">
                  <div><p className="text-sm text-white">{t.topic}</p><p className="text-xs text-slate-400">{t.subject} · {t.correct}/{t.attempted} correct</p></div>
                  <Badge tone="red">{t.accuracy}%</Badge>
                </div>
              ))}
              <p className="text-xs text-slate-500 mt-2">Recommendation: revise these topics in the Revision Centre and retry the questions you got wrong.</p>
            </div>
          )}
        </div>
      </div>

      {overview.subjects.length > 0 && (
        <div className="card-premium p-5">
          <p className="font-semibold text-white mb-4">Subject accuracy</p>
          <div className="space-y-2">
            {overview.subjects.map((s) => (
              <div key={s.subject} className="flex items-center gap-3">
                <p className="text-xs text-slate-400 w-36 truncate">{s.subject}</p>
                <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                  <div className={`h-full rounded-full ${(s.accuracy ?? 0) >= 75 ? "bg-emerald-500" : (s.accuracy ?? 0) >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${s.accuracy ?? 0}%` }} />
                </div>
                <p className="text-xs text-slate-300 w-16 text-right">{s.accuracy !== null ? `${s.accuracy}%` : "—"}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {overview.recent_activity.length > 0 && (
        <div className="card-premium p-5">
          <p className="font-semibold text-white mb-3 flex items-center gap-2"><History className="w-4 h-4 text-gold-soft" /> Recent activity</p>
          <div className="space-y-2">
            {overview.recent_activity.slice(0, 8).map((a, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg bg-white/[0.04] border border-white/10 px-3 py-2">
                <p className="text-sm text-slate-200 truncate">
                  <span className="text-gold-soft capitalize mr-1.5">{a.kind}</span>
                  {a.title}{a.percentage !== null && a.percentage !== undefined ? ` — ${a.percentage}%` : ""}
                </p>
                {a.at && <p className="text-xs text-slate-500 shrink-0 ml-2">{new Date(a.at).toLocaleString()}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
