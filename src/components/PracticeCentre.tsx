import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Search, Clock, CheckCircle2, ChevronLeft, ChevronRight, GraduationCap, XCircle } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { callFunction } from "../lib/api";
import { Badge, Button, EmptyState, Modal, Spinner } from "./ui";

interface PracticeTestRow {
  id: string;
  title: string;
  subject: string;
  topic: string | null;
  instructions: string | null;
  time_limit_minutes: number | null;
  created_at: string;
}

interface PracticeAttemptRow {
  id: string;
  test_id: string;
  submitted_at: string | null;
  total_questions: number;
  correct_count: number | null;
  percentage: number | null;
}

interface RunnerQuestion {
  id: string;
  number: number;
  question_text: string;
  options: { A: string; B: string; C: string; D: string };
  selected: "A" | "B" | "C" | "D" | null;
}

interface ReviewRow {
  question_number: number;
  question_text: string;
  options: { A: string; B: string; C: string; D: string };
  selected: string | null;
  correct_option: string;
  is_correct: boolean;
  explanation: string | null;
}

type Screen =
  | { kind: "list" }
  | { kind: "runner"; attemptId: string; test: PracticeTestRow; questions: RunnerQuestion[] }
  | { kind: "result"; attemptId: string };

export function PracticeCentre() {
  const [tests, setTests] = useState<PracticeTestRow[] | null>(null);
  const [attempts, setAttempts] = useState<PracticeAttemptRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [screen, setScreen] = useState<Screen>({ kind: "list" });
  const [startTarget, setStartTarget] = useState<PracticeTestRow | null>(null);
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      const res = await callFunction<{ tests: PracticeTestRow[]; attempts: PracticeAttemptRow[] }>("student_exam_api", "list_practice", {}, token);
      setTests(res.tests ?? []);
      setAttempts(res.attempts ?? []);
    } catch {
      setError("Could not load practice tests. Check your connection and try again.");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (screen.kind !== "list") return;
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [screen.kind, load]);

  const attemptByTest = useMemo(() => {
    const map = new Map<string, PracticeAttemptRow>();
    for (const a of attempts) map.set(a.test_id, a);
    return map;
  }, [attempts]);

  const subjects = useMemo(() => Array.from(new Set((tests ?? []).map((t) => t.subject))), [tests]);

  const filtered = useMemo(() => {
    let list = tests ?? [];
    if (search.trim()) {
      const s = search.trim().toLowerCase();
      list = list.filter((t) => t.title.toLowerCase().includes(s) || (t.topic ?? "").toLowerCase().includes(s));
    }
    if (subjectFilter !== "all") list = list.filter((t) => t.subject === subjectFilter);
    return list;
  }, [tests, search, subjectFilter]);

  const startTest = async () => {
    if (!startTarget) return;
    setStarting(true);
    setError(null);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      const res = await callFunction<{ attempt_id: string; test: PracticeTestRow; questions: RunnerQuestion[] }>(
        "student_exam_api", "start_practice", { test_id: startTarget.id }, token
      );
      setScreen({ kind: "runner", attemptId: res.attempt_id, test: res.test, questions: res.questions });
      setStartTarget(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the practice test");
    }
    setStarting(false);
  };

  if (screen.kind === "runner") {
    return (
      <PracticeRunner
        attemptId={screen.attemptId}
        test={screen.test}
        questions={screen.questions}
        onDone={(attemptId) => setScreen({ kind: "result", attemptId })}
        onBack={() => { setScreen({ kind: "list" }); load(); }}
      />
    );
  }

  if (screen.kind === "result") {
    return <PracticeResult attemptId={screen.attemptId} onBack={() => { setScreen({ kind: "list" }); load(); }} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title or topic..." className="input-dark w-full pl-9" />
        </div>
        <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className="input-dark w-auto">
          <option value="all">All subjects</option>
          {subjects.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {error && <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>}

      {tests === null && !error ? <Spinner /> : filtered.length === 0 ? (
        <EmptyState title="No practice tests available" message="Your teacher has not published any practice tests yet. Check back later." />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {filtered.map((test) => {
            const attempt = attemptByTest.get(test.id);
            return (
              <div key={test.id} className="card-premium p-5 flex flex-col">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="font-semibold text-white">{test.title}</h3>
                  {attempt?.submitted_at ? <Badge tone="green">Done</Badge> : attempt ? <Badge tone="amber">In Progress</Badge> : <Badge tone="gold">New</Badge>}
                </div>
                <p className="text-sm text-slate-400 mb-1">{test.subject}{test.topic ? ` — ${test.topic}` : ""}</p>
                {test.time_limit_minutes && (
                  <p className="text-xs text-slate-500 flex items-center gap-1 mb-1"><Clock className="w-3.5 h-3.5" /> {test.time_limit_minutes} minutes</p>
                )}
                {attempt?.submitted_at && attempt.percentage !== null && (
                  <p className="text-xs text-emerald-300 flex items-center gap-1 mb-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Last score: {attempt.correct_count}/{attempt.total_questions} ({attempt.percentage}%)
                  </p>
                )}
                <div className="mt-auto pt-3 flex gap-2">
                  <Button small onClick={() => setStartTarget(test)}>{attempt && !attempt.submitted_at ? "Continue" : "Start Practice"}</Button>
                  {attempt?.submitted_at && (
                    <Button variant="secondary" small onClick={() => setScreen({ kind: "result", attemptId: attempt.id })}>View Result</Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={!!startTarget} onClose={() => setStartTarget(null)} title={startTarget?.title ?? ""}>
        <p className="text-sm text-slate-300 mb-2">{startTarget?.instructions || "Answer all questions, then submit to see your score instantly."}</p>
        {startTarget?.time_limit_minutes && (
          <p className="text-sm text-amber-300 mb-4 flex items-center gap-2"><Clock className="w-4 h-4" /> You have {startTarget.time_limit_minutes} minutes.</p>
        )}
        <p className="text-xs text-slate-500 mb-6">Practice results are for learning only — they do not affect your official mock examination results.</p>
        <div className="flex gap-3 justify-end">
          <Button variant="secondary" onClick={() => setStartTarget(null)}>Not Now</Button>
          <Button disabled={starting} onClick={startTest}>{starting ? "Loading..." : "Begin Test"}</Button>
        </div>
      </Modal>
    </div>
  );
}

function PracticeRunner({ attemptId, test, questions, onDone, onBack }: {
  attemptId: string;
  test: PracticeTestRow;
  questions: RunnerQuestion[];
  onDone: (attemptId: string) => void;
  onBack: () => void;
}) {
  const [current, setCurrent] = useState(0);
  const [qs, setQs] = useState<RunnerQuestion[]>(questions);
  const [remaining, setRemaining] = useState(test.time_limit_minutes ? test.time_limit_minutes * 60 : null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deadlineRef = useRef<number | null>(test.time_limit_minutes ? Date.now() + test.time_limit_minutes * 60_000 : null);
  const submittingRef = useRef(false);

  const doSubmit = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) throw new Error("offline");
      await callFunction("student_exam_api", "submit_practice", { attempt_id: attemptId }, token);
      onDone(attemptId);
    } catch {
      setError("Could not submit. Check your connection and try again.");
      submittingRef.current = false;
    }
    setSubmitting(false);
  }, [attemptId, onDone]);

  useEffect(() => {
    if (remaining === null) return;
    const iv = setInterval(() => {
      setRemaining(() => {
        const next = deadlineRef.current ? Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)) : 0;
        if (next <= 0) {
          clearInterval(iv);
          void doSubmit();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [remaining === null, doSubmit]);

  const choose = async (letter: "A" | "B" | "C" | "D") => {
    const q = qs[current];
    const already = q.selected === letter;
    setQs((list) => list.map((x) => (x.id === q.id ? { ...x, selected: already ? null : letter } : x)));
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      await callFunction("student_exam_api", "save_practice_answer", { attempt_id: attemptId, question_id: q.id, selected_option: already ? null : letter }, token);
    } catch { /* retry happens on next selection; state kept locally */ }
  };

  const q = qs[current];
  const answered = qs.filter((x) => x.selected).length;
  const mm = remaining !== null ? String(Math.floor(remaining / 60)).padStart(2, "0") : null;
  const ss = remaining !== null ? String(remaining % 60).padStart(2, "0") : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-white">{test.title}</p>
          <p className="text-xs text-slate-400">{test.subject}{test.topic ? ` — ${test.topic}` : ""}</p>
        </div>
        {mm !== null && ss !== null && (
          <div className={`px-4 py-1.5 rounded-lg font-mono font-semibold text-lg border ${remaining! < 60 ? "bg-red-500/15 text-red-300 border-red-500/40" : "bg-gold-500/10 text-gold-soft border-gold-500/40"}`}>
            {mm}:{ss}
          </div>
        )}
      </div>

      {error && <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>}

      {q ? (
        <div className="card-premium p-6">
          <p className="text-sm text-slate-400 mb-3">Question {current + 1} of {qs.length}</p>
          <p className="text-lg text-white leading-relaxed mb-5">{q.question_text}</p>
          <div className="space-y-3">
            {(["A", "B", "C", "D"] as const).map((letter) => (
              <button
                key={letter}
                onClick={() => choose(letter)}
                className={`w-full text-left px-4 py-3.5 rounded-lg border-2 transition flex items-start gap-3 ${
                  q.selected === letter ? "border-gold-500 bg-gold-500/10" : "border-white/10 hover:border-gold-500/40 bg-white/[0.03]"
                }`}
              >
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${q.selected === letter ? "btn-gold" : "bg-white/10 text-slate-300"}`}>{letter}</span>
                <span className="text-slate-100 pt-1">{q.options[letter]}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between mt-8 pt-5 border-t border-gold-500/15">
            <Button variant="secondary" onClick={() => setCurrent((c) => Math.max(0, c - 1))} disabled={current === 0}>
              <ChevronLeft className="w-4 h-4" /> Previous
            </Button>
            {current < qs.length - 1 ? (
              <Button onClick={() => setCurrent((c) => Math.min(qs.length - 1, c + 1))}>Next <ChevronRight className="w-4 h-4 inline ml-1" /></Button>
            ) : (
              <Button onClick={() => setConfirmOpen(true)}>Submit Practice Test</Button>
            )}
          </div>
        </div>
      ) : (
        <EmptyState title="No questions yet" message="This test has no questions. Ask your teacher to add some." />
      )}

      <div className="card-premium p-4">
        <p className="text-sm text-slate-300 mb-3">{answered} of {qs.length} answered</p>
        <div className="flex flex-wrap gap-2">
          {qs.map((x, i) => (
            <button
              key={x.id}
              onClick={() => setCurrent(i)}
              className={`w-9 h-9 rounded text-sm font-medium transition ${
                i === current ? "btn-gold ring-2 ring-gold-500/60" : x.selected ? "bg-gold-500/25 text-gold-soft border border-gold-500/50" : "bg-white/[0.06] text-slate-300 border border-white/10"
              }`}
            >{i + 1}</button>
          ))}
        </div>
        <Button variant="danger" className="w-full mt-4" onClick={() => setConfirmOpen(true)}>End Practice Test</Button>
        <button onClick={onBack} className="w-full mt-2 text-xs text-slate-400 hover:text-gold-soft">Leave without submitting (your answers are saved)</button>
      </div>

      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title="Submit Practice Test?">
        <p className="text-slate-300 mb-6">You answered {answered} of {qs.length} questions. Your score is marked instantly after submitting.</p>
        <div className="flex gap-3 justify-end">
          <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Keep Working</Button>
          <Button variant="danger" disabled={submitting} onClick={async () => { setConfirmOpen(false); await doSubmit(); }}>{submitting ? "Submitting..." : "Yes, Submit"}</Button>
        </div>
      </Modal>
    </div>
  );
}

function PracticeResult({ attemptId, onBack }: { attemptId: string; onBack: () => void }) {
  const [data, setData] = useState<{ correct_count: number; total_questions: number; percentage: number; review: ReviewRow[]; test: { title: string } | null } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const session = await supabase.auth.getSession();
        const token = session.data.session?.access_token;
        if (!token) return;
        const res = await callFunction<{ correct_count: number; total_questions: number; percentage: number; review: ReviewRow[]; test: { title: string } | null }>(
          "student_exam_api", "practice_result", { attempt_id: attemptId }, token
        );
        setData(res);
      } catch {
        setError("Could not load your result. Try again.");
      }
    })();
  }, [attemptId]);

  if (error) return <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>;
  if (!data) return <Spinner />;

  const { review } = data;
  const correct = review.filter((r) => r.is_correct).length;
  const wrong = review.filter((r) => !r.is_correct && r.selected).length;
  const skipped = review.filter((r) => !r.selected).length;

  return (
    <div className="space-y-5">
      <div className="card-premium p-6 text-center">
        <div className="w-14 h-14 rounded-full bg-gold-500/15 text-gold-soft border border-gold-500/40 flex items-center justify-center mx-auto mb-4">
          <GraduationCap className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-white mb-1">{data.test?.title ?? "Practice Result"}</h2>
        <p className="text-4xl font-bold text-gold-soft mb-2">{data.percentage}%</p>
        <p className="text-sm text-slate-300">{data.correct_count} of {data.total_questions} correct</p>
        <div className="flex justify-center gap-4 mt-4 text-xs">
          <span className="text-emerald-300 flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> {correct} correct</span>
          <span className="text-red-300 flex items-center gap-1"><XCircle className="w-4 h-4" /> {wrong} wrong</span>
          <span className="text-slate-400">{skipped} unanswered</span>
        </div>
        <p className="text-xs text-slate-500 mt-4">Practice results do not affect your official mock examination results.</p>
        <Button onClick={onBack} className="mt-4">Back to Practice Centre</Button>
      </div>

      <div className="space-y-3">
        {review.map((r, i) => (
          <div key={i} className={`card-premium p-5 border-l-4 ${r.is_correct ? "border-l-emerald-400" : r.selected ? "border-l-red-400" : "border-l-slate-500"}`}>
            <p className="text-sm text-white font-medium mb-2">{r.question_number}. {r.question_text}</p>
            <div className="grid sm:grid-cols-2 gap-1.5 text-sm mb-2">
              {(["A", "B", "C", "D"] as const).map((l) => {
                const isCorrect = String(r.correct_option) === l;
                const isChosen = r.selected === l;
                return (
                  <p key={l} className={`${isCorrect ? "text-emerald-300 font-medium" : isChosen ? "text-red-300" : "text-slate-400"}`}>
                    {l}. {r.options[l]} {isCorrect && "✓"} {isChosen && !isCorrect && "✗"}
                  </p>
                );
              })}
            </div>
            {!r.selected && <p className="text-xs text-slate-500 mb-1">You did not answer this question.</p>}
            {r.explanation && <p className="text-xs text-gold-soft bg-gold-500/5 border border-gold-500/20 rounded-lg px-3 py-2"><BookOpen className="w-3.5 h-3.5 inline mr-1" />{r.explanation}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
