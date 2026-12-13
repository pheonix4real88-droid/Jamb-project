import { useEffect, useRef, useState, useCallback } from "react";
import { ChevronLeft, ChevronRight, AlertTriangle, Clock, Calculator, X } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { callFunction } from "../lib/api";
import { isNative, useAndroidBack } from "../lib/native";
import { Button, Modal, Spinner } from "./ui";
import type { ExamQuestion } from "../lib/types";

function ExamCalculator({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [display, setDisplay] = useState("0");
  const [acc, setAcc] = useState<number | null>(null);
  const [op, setOp] = useState<null | "+" | "-" | "*" | "/">(null);
  const [freshEntry, setFreshEntry] = useState(true);

  const inputDigit = (d: string) => {
    setDisplay((cur) => (freshEntry || cur === "0" ? d : cur + d));
    setFreshEntry(false);
  };
  const inputDot = () => {
    if (freshEntry) { setDisplay("0."); setFreshEntry(false); return; }
    if (!display.includes(".")) setDisplay(display + ".");
  };
  const applyOp = (nextOp: "+" | "-" | "*" | "/") => {
    const val = parseFloat(display);
    if (acc === null || op === null || !freshEntry) {
      setAcc(op !== null && acc !== null && !freshEntry ? compute(acc, val, op) : val);
      if (op !== null && acc !== null && !freshEntry) setDisplay(String(compute(acc, val, op)));
    }
    setOp(nextOp);
    setFreshEntry(true);
  };
  const equals = () => {
    if (op === null || acc === null) return;
    const val = parseFloat(display);
    const result = compute(acc, val, op);
    setDisplay(String(result));
    setAcc(null);
    setOp(null);
    setFreshEntry(true);
  };
  const clear = () => { setDisplay("0"); setAcc(null); setOp(null); setFreshEntry(true); };

  const compute = (a: number, b: number, o: "+" | "-" | "*" | "/") => {
    if (o === "+") return a + b;
    if (o === "-") return a - b;
    if (o === "*") return a * b;
    return b === 0 ? NaN : a / b;
  };

  if (!open) return null;
  return (
    <div className="fixed top-20 right-4 z-40 bg-panel rounded-2xl shadow-2xl border border-gold-500/30 w-64 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-white/[0.04]">
        <span className="text-xs text-slate-300 flex items-center gap-1.5"><Calculator className="w-3.5 h-3.5 text-gold-soft" /> Calculator</span>
        <button onClick={onClose} className="text-slate-400 hover:text-gold-soft"><X className="w-4 h-4" /></button>
      </div>
      <div className="px-4 py-3 bg-ink-900 text-right">
        <p className="text-2xl font-mono text-gold-soft truncate">{display}</p>
      </div>
      <div className="grid grid-cols-4 gap-1.5 p-3">
        {["7","8","9","/","4","5","6","*","1","2","3","-","0",".","=","+"].map((k) => (
          <button key={k}
            onClick={() => {
              if (/[0-9]/.test(k)) inputDigit(k);
              else if (k === ".") inputDot();
              else if (k === "=") equals();
              else applyOp(k as "+" | "-" | "*" | "/");
            }}
            className={`py-2.5 rounded-lg text-sm font-medium transition ${
              k === "=" ? "btn-gold"
              : "+-*/".includes(k) ? "bg-white/10 text-gold-soft hover:bg-white/20 border border-gold-500/25"
              : "bg-white/[0.06] text-white hover:bg-white/[0.12] border border-white/10"
            }`}
          >{k}</button>
        ))}
      </div>
      <div className="px-3 pb-3">
        <button onClick={clear} className="w-full py-2 rounded-lg bg-red-500/20 text-red-400 text-xs font-medium hover:bg-red-500/30 transition">Clear</button>
      </div>
    </div>
  );
}

interface Props {
  attemptId: string;
  title: string;
  durationMinutes: number;
  onFinished: () => void;
}

export function CbtExam({ attemptId, title, durationMinutes, onFinished }: Props) {
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [current, setCurrent] = useState(0);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<null | boolean>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [timeWarning, setTimeWarning] = useState<null | 10 | 5 | 1>(null);
  const [remaining, setRemaining] = useState(durationMinutes * 60);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "offline">("saved");
  const [exitCount, setExitCount] = useState(0);
  const [exitWarning, setExitWarning] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submittedRef = useRef(false);
  const submittingRef = useRef(false);
  const questionsRef = useRef<ExamQuestion[]>([]);
  const currentRef = useRef(0);
  const startedAtRef = useRef<number>(Date.now());
  const deadlineRef = useRef<number | null>(null);
  const pendingAnswersRef = useRef<Map<string, "A" | "B" | "C" | "D">>(new Map());
  const flushLockRef = useRef(false);
  const flushRef = useRef<() => Promise<void>>(async () => undefined);

  questionsRef.current = questions;
  currentRef.current = current;

  const getToken = async () => {
    const s = await supabase.auth.getSession();
    return s.data.session?.access_token;
  };

  const flushAnswers = useCallback(async () => {
    if (submittedRef.current || pendingAnswersRef.current.size === 0 || flushLockRef.current) return;
    flushLockRef.current = true;
    try {
      const token = await getToken();
      if (!token) { setSaveState("offline"); return; }
      setSaveState("saving");
      while (pendingAnswersRef.current.size > 0) {
        const snapshot = Array.from(pendingAnswersRef.current.entries());
        for (const [questionId, selected] of snapshot) {
          await callFunction("student_exam_api", "save_answer", { attempt_id: attemptId, attempt_question_id: questionId, selected_option: selected }, token);
          if (pendingAnswersRef.current.get(questionId) === selected) pendingAnswersRef.current.delete(questionId);
        }
      }
      setSaveState("saved");
    } catch {
      setSaveState("offline");
    } finally {
      flushLockRef.current = false;
    }
  }, [attemptId]);

  flushRef.current = flushAnswers;

  const doSubmit = useCallback(async (auto: boolean) => {
    if (submittedRef.current || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    await flushAnswers();
    try {
      const token = await getToken();
      if (!token) throw new Error("offline");
      const response = await callFunction<{ ok: boolean; already_submitted?: boolean; status?: string }>("student_exam_api", "submit_exam", { attempt_id: attemptId, auto_submitted: auto }, token);
      submittedRef.current = true;
      setSubmitted(auto || response.status === "auto_submitted");
    } catch {
      setSubmitError("Submission could not be confirmed. Check your connection and try again.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [attemptId, flushAnswers]);

  // Load exam
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const res = await callFunction<{ questions: ExamQuestion[]; attempt: { started_at: string; status: string; deadline_at?: string; current_question?: number; exit_count?: number } }>(
          "student_exam_api", "get_exam", { attempt_id: attemptId }, token
        );
        if (cancelled) return;
        if (res.attempt.status !== "in_progress") {
          setSubmitted(res.attempt.status === "auto_submitted");
          setLoading(false);
          return;
        }
        setQuestions(res.questions);
        startedAtRef.current = new Date(res.attempt.started_at).getTime();
        deadlineRef.current = res.attempt.deadline_at ? new Date(res.attempt.deadline_at).getTime() : startedAtRef.current + durationMinutes * 60_000;
        setRemaining(Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)));
        setCurrent(Math.min(Math.max(0, res.attempt.current_question ?? 0), Math.max(0, res.questions.length - 1)));
        setExitCount(res.attempt.exit_count ?? 0);
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setSubmitted(false);
          setLoading(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [attemptId, durationMinutes]);

  // Heartbeat every 30 seconds (server sweep auto-submits if this stops for 90s)
  useEffect(() => {
    if (loading) return;
    const iv = setInterval(async () => {
      if (submittedRef.current) return;
      try {
        const token = await getToken();
        if (token) {
          const response = await callFunction<{ status: string; deadline_at?: string; exit_count?: number }>("student_exam_api", "heartbeat", { attempt_id: attemptId, current_question: currentRef.current }, token);
          if (response.deadline_at) deadlineRef.current = new Date(response.deadline_at).getTime();
          if (response.exit_count !== undefined) setExitCount(response.exit_count);
          if (response.status === "auto_submitted") {
            submittedRef.current = true;
            setSubmitted(true);
          }
        }
      } catch { setSaveState((state) => state === "saved" ? "offline" : state); }
    }, 30_000);
    return () => clearInterval(iv);
  }, [loading, attemptId]);

  // Countdown timer
  useEffect(() => {
    if (loading || submittedRef.current) return;
    const iv = setInterval(() => {
      setRemaining(() => {
        const next = deadlineRef.current ? Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)) : 0;
        if (next <= 0) {
          clearInterval(iv);
          void doSubmit(true);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [loading, doSubmit]);

  // Timer warnings at 10 minutes, 5 minutes and 1 minute remaining
  useEffect(() => {
    const minsLeft = remaining / 60;
    if (remaining <= 60) setTimeWarning(1);
    else if (remaining <= 300) setTimeWarning(5);
    else if (remaining <= 600) setTimeWarning(10);
    else setTimeWarning(null);
  }, [remaining]);

  // A page must remain hidden briefly before it is treated as a confirmed departure.
  // This avoids counting quick focus changes and ordinary connection failures.
  useEffect(() => {
    if (loading) return;
    let hideTimer: number | null = null;
    const onVisibility = () => {
      if (document.visibilityState === "hidden" && !submittedRef.current) {
        hideTimer = window.setTimeout(async () => {
          await flushRef.current();
          try {
            const token = await getToken();
            if (!token) return;
            const response = await callFunction<{ status: string; exit_count: number; warning?: boolean }>("student_exam_api", "record_exit", { attempt_id: attemptId }, token, true);
            setExitCount(response.exit_count ?? 0);
            if (response.warning) setExitWarning(true);
            if (response.status === "auto_submitted") {
              submittedRef.current = true;
              setSubmitted(true);
            }
          } catch { /* network interruptions are not counted as exits */ }
        }, 1500);
      } else if (hideTimer !== null) {
        window.clearTimeout(hideTimer);
        hideTimer = null;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loading, attemptId]);

  const saveAnswer = (aqId: string, sel: "A" | "B" | "C" | "D") => {
    setQuestions((qs) => qs.map((q) => (q.id === aqId ? { ...q, selected: sel } : q)));
    pendingAnswersRef.current.set(aqId, sel);
    void flushAnswers();
  };

  // Android back button: ask for confirmation instead of leaving the exam
  // immediately. Answers stay intact (they are already autosaved), and this
  // never touches the server-side two-exit protection — declining simply
  // returns to the paper; accepting calls the normal onFinished cleanup.
  const [showBackConfirm, setShowBackConfirm] = useState(false);
  useAndroidBack(() => {
    if (loading || submittedRef.current) return false;
    if (isNative()) {
      setShowBackConfirm(true);
      return true;
    }
    return false;
  });

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-ink"><Spinner /></div>;
  }

  if (submitted !== null) {
    return (
      <div className="min-h-screen bg-ink text-white flex items-center justify-center px-4">
        <div className="max-w-md w-full card-premium rounded-2xl p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-gold-500/15 text-gold-soft border border-gold-500/40 flex items-center justify-center mx-auto mb-5">
            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
          </div>
          <h2 className="text-xl font-bold mb-3">Examination Submitted</h2>
          <p className="text-slate-300 leading-relaxed">
            Your examination has been submitted successfully. Please contact your teacher for further information.
          </p>
          {submitted && (
            <p className="mt-4 text-sm text-amber-400 flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              You left the examination page, so it was submitted automatically.
            </p>
          )}
          <Button onClick={onFinished} className="mt-6 w-full">
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const q = questions[current];
  const answered = questions.filter((x) => x.selected).length;
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  const lowTime = remaining < 300;
  const warningLabel = timeWarning === 1 ? "1 minute left!" : timeWarning === 5 ? "5 minutes left" : timeWarning === 10 ? "10 minutes left" : null;

  return (
    <div className="min-h-screen bg-ink">
      <header className="bg-ink-900/85 backdrop-blur border-b border-gold-500/20 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-white text-sm sm:text-base">{title}</p>
            <p className="text-xs text-slate-400">JAMB CBT - Mock Examination</p>
          </div>
          <div className="text-xs text-slate-400 hidden sm:block" aria-live="polite">
            {saveState === "saving" ? "Saving answers..." : saveState === "offline" ? "Connection lost — retrying" : "Answers saved"}
          </div>
          <div className={`px-4 py-1.5 rounded-lg font-mono font-semibold text-lg border ${lowTime ? "bg-red-500/15 text-red-300 border-red-500/40" : "bg-gold-500/10 text-gold-soft border-gold-500/40"}`}>
            <span className="flex items-center gap-2"><Clock className="w-4 h-4" />{mm}:{ss}</span>
          </div>
        </div>
        {warningLabel && (
          <div className={`text-center text-sm font-medium py-1.5 ${timeWarning === 1 ? "bg-red-500/20 text-red-300" : timeWarning === 5 ? "bg-red-500/10 text-red-300" : "bg-amber-500/10 text-amber-300"}`}>
            {warningLabel}
          </div>
        )}
      </header>

      {exitWarning && (
        <div className="max-w-6xl mx-auto px-4 pt-4">
          <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200" role="alert">
            Warning: you have left the examination page once. Leaving the examination page one more time will automatically submit your examination.
            <button className="ml-3 text-amber-100 underline" onClick={() => setExitWarning(false)}>Dismiss</button>
          </div>
        </div>
      )}
      {submitError && (
        <div className="max-w-6xl mx-auto px-4 pt-4">
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200" role="alert">{submitError}</div>
        </div>
      )}
      <main className="max-w-6xl mx-auto px-4 py-6 grid lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          {q && (
            <div className="card-premium p-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-slate-400">
                  Question {current + 1} of {questions.length}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-gold-500/10 text-gold-soft border border-gold-500/30 font-medium">{q.subject}</span>
              </div>
              <p className="text-lg text-white leading-relaxed mb-6">{q.question_text}</p>

              <div className="space-y-3">
                {(["A", "B", "C", "D"] as const).map((letter) => (
                  <button
                    key={letter}
                    onClick={() => saveAnswer(q.id, letter)}
                    className={`w-full text-left px-4 py-3.5 rounded-lg border-2 transition flex items-start gap-3 ${
                      q.selected === letter
                        ? "border-gold-500 bg-gold-500/10"
                        : "border-white/10 hover:border-gold-500/40 bg-white/[0.03]"
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${
                      q.selected === letter ? "btn-gold" : "bg-white/10 text-slate-300"
                   }`}>
                      {letter}
                    </span>
                    <span className="text-slate-100 pt-1">{q.options[letter]}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between mt-8 pt-5 border-t border-gold-500/15">
                <Button variant="secondary" onClick={() => setCurrent((c) => Math.max(0, c - 1))} disabled={current === 0}>
                  <span className="flex items-center gap-1"><ChevronLeft className="w-4 h-4" /> Previous</span>
                </Button>
                {current < questions.length - 1 ? (
                  <Button onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}>
                    Next <ChevronRight className="w-4 h-4 inline ml-1" />
                  </Button>
                ) : (
                  <Button onClick={() => setShowSubmitConfirm(true)}>
                    Submit Examination
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-1">
          <div className="card-premium p-5 sticky top-20">
            <p className="text-sm font-semibold text-white mb-1">Question Navigator</p>
            <p className="text-xs text-slate-400 mb-4">{answered} of {questions.length} answered</p>
            <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-2 mb-4">
              {questions.map((qq, i) => (
                <button
                  key={qq.id}
                  onClick={() => setCurrent(i)}
                  className={`w-full aspect-square rounded text-xs font-medium transition ${
                    i === current
                      ? "btn-gold ring-2 ring-gold-500/60 ring-offset-2 ring-offset-ink-900"
                      : qq.selected
                        ? "bg-gold-500/25 text-gold-soft border border-gold-500/50 hover:bg-gold-500/35"
                        : "bg-white/[0.06] text-slate-300 border border-white/10 hover:bg-white/[0.12]"
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="space-y-1.5 text-xs text-slate-400 mb-5">
              <p><span className="inline-block w-3 h-3 rounded bg-gold-500/60 border border-gold-500 mr-2" />Answered</p>
              <p><span className="inline-block w-3 h-3 rounded bg-white/[0.06] border border-white/10 mr-2" />Not answered</p>
            </div>
            <Button
              variant="danger"
              className="w-full"
              onClick={() => setShowSubmitConfirm(true)}
            >
              End Exam
            </Button>
            <button
              onClick={() => setCalcOpen(true)}
              className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-gold-500/30 text-sm font-medium text-gold-soft hover:bg-gold-500/10 transition"
            >
              <Calculator className="w-4 h-4" /> Calculator
            </button>
            <p className="text-xs text-slate-400 mt-3 leading-relaxed">
              Confirmed departures are recorded. The second confirmed departure submits the examination automatically. Current exits: {exitCount}/2.
            </p>
          </div>
        </div>
      </main>

      <Modal open={showSubmitConfirm} onClose={() => setShowSubmitConfirm(false)} title="Submit Examination?">
        <p className="text-slate-300 mb-2">
          You have answered <span className="font-semibold text-gold-soft">{answered}</span> of{" "}
          <span className="font-semibold text-gold-soft">{questions.length}</span> questions.
        </p>
        {answered < questions.length && (
          <p className="text-amber-600 text-sm mb-2">Unanswered questions will be marked as incorrect.</p>
        )}
        <p className="text-slate-500 text-sm mb-6">
          Once submitted, you cannot return to this examination.
        </p>
        <div className="flex gap-3 justify-end">
          <Button variant="secondary" onClick={() => setShowSubmitConfirm(false)}>Keep Working</Button>
          <Button
            variant="danger"
            disabled={submitting}
            onClick={async () => { setShowSubmitConfirm(false); await doSubmit(false); }}
          >
            {submitting ? "Submitting..." : "Yes, Submit"}
          </Button>
        </div>
      </Modal>

      <Modal open={showBackConfirm} onClose={() => setShowBackConfirm(false)} title="Leave Examination?">
        <p className="text-slate-300 mb-2">
          Your answers are saved automatically. Leaving this screen does not submit your paper, but
          your examination timer keeps running.
        </p>
        <div className="flex gap-3 justify-end">
          <Button variant="secondary" onClick={() => setShowBackConfirm(false)}>Stay in Exam</Button>
          <Button variant="danger" onClick={() => { setShowBackConfirm(false); onFinished(); }}>
            Leave Exam
          </Button>
        </div>
      </Modal>

      <ExamCalculator open={calcOpen} onClose={() => setCalcOpen(false)} />
    </div>
  );
}
