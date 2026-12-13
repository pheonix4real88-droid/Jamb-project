import { useEffect, useState, useCallback, useRef } from "react";
import {
  Bell, BookOpen, ClipboardList, Clock, FileText, Lock, AlertTriangle, TrendingUp, MessageCircle,
  Send, LogOut, Settings, GraduationCap, Sun, ChevronDown, Trophy,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { callFunction } from "../lib/api";
import { useAndroidBack } from "../lib/native";
import { Badge, Button, Spinner, EmptyState } from "./ui";
import { Avatar, ProfilePictureSettings } from "./StudentSettings";
import { StudentDashboard, type LoungeTab } from "./StudentDashboard";
import { CATEGORY_LABELS, CATEGORY_SUBJECTS, type Student, type Mock, type StudentAttempt, type Notification } from "../lib/types";
import { CbtExam } from "./CbtExam";
import { WinnerPosterModal } from "./teacher/WinnerPosterModal";
import { formatDuration } from "./teacher/boardRenderer";
import { StudentChat } from "./StudentChat";
import { PracticeCentre } from "./PracticeCentre";
import { StudentLounge } from "./StudentLounge";
import { StudentConnect } from "./StudentConnect";

interface MeResponse {
  student: Student;
  attempts: StudentAttempt[];
}

export function StudentPortal({ onSignOut }: { onSignOut: () => void }) {
  const [data, setData] = useState<MeResponse | null>(null);
  const [mocks, setMocks] = useState<Mock[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showChat, setShowChat] = useState(false);
  const [showPractice, setShowPractice] = useState(false);
  const [showLounge, setShowLounge] = useState(false);
  const [loungeTab, setLoungeTab] = useState<LoungeTab>("lounge");
  const [showConnect, setShowConnect] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeExam, setActiveExam] = useState<{ mockId: string; title: string; duration: number; attemptId: string } | null>(null);
  const [posterAttemptId, setPosterAttemptId] = useState<string | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const identityStudent = data?.student;
  const menuRef = useRef<HTMLDivElement>(null);

  const loadMocks = useCallback(async () => {
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      const mocksRes = await callFunction<{ mocks: Mock[] }>("student_exam_api", "list_mocks", {}, token);
      setMocks(mocksRes.mocks);
    } catch (err) {
      console.error(err);
    }
  }, []);

  // Scheduled mocks unlock server-side when the opening time arrives; poll so the
  // dashboard reflects that without a manual page reload.
  useEffect(() => {
    if (showChat || activeExam) return;
    const t = setInterval(loadMocks, 60_000);
    return () => clearInterval(t);
  }, [loadMocks, showChat, activeExam]);

  const loadData = useCallback(async () => {
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      const me = await callFunction<MeResponse>("student_exam_api", "me", {}, token);
      setData(me);
      await loadMocks();
      const { data: notifs } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);
      setNotifications((notifs ?? []) as Notification[]);
      const unread = await callFunction<{ unread_count: number }>("student_exam_api", "chat_unread", {}, token);
      setUnreadCount(unread.unread_count);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }, [loadMocks]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // Android back button: close popovers, then back out of sub-screens to the
  // dashboard; from the dashboard itself let the press fall through so the
  // app can exit normally.
  useAndroidBack(() => {
    if (menuOpen) { setMenuOpen(false); return true; }
    if (activeExam) return false;
    if (showSettings) { setShowSettings(false); return true; }
    if (showConnect) { setShowConnect(false); return true; }
    if (showLounge) { setShowLounge(false); return true; }
    if (showPractice) { setShowPractice(false); return true; }
    if (showChat) { setShowChat(false); loadData(); return true; }
    return false;
  });

  const scheduleInfo = (mock: Mock): { kind: "upcoming" | "closed"; when: string } | null => {
    if (mock.available !== false) return null;
    const now = Date.now();
    const opensAt = mock.start_date ? Date.parse(mock.start_date) : null;
    const closesAt = mock.close_date ? Date.parse(mock.close_date) : null;
    if (opensAt && opensAt > now) return { kind: "upcoming", when: new Date(opensAt).toLocaleString() };
    if (closesAt && closesAt < now) return { kind: "closed", when: new Date(closesAt).toLocaleString() };
    return null;
  };

  const startExam = async (mock: Mock) => {
    setStartError(null);
    setStarting(mock.id);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      const res = await callFunction<{ attempt_id: string; started_at: string; duration_minutes: number }>(
        "student_exam_api", "start_exam", { mock_id: mock.id }, token
      );
      setActiveExam({ mockId: mock.id, title: mock.title, duration: res.duration_minutes, attemptId: res.attempt_id });
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Could not start examination");
    }
    setStarting(null);
  };

  if (activeExam) {
    return (
      <CbtExam
        attemptId={activeExam.attemptId}
        title={activeExam.title}
        durationMinutes={activeExam.duration}
        onFinished={() => { setActiveExam(null); setLoading(true); loadData(); }}
      />
    );
  }

  if (showLounge) {
    return (
      <div className="min-h-screen bg-ink">
        <header className="bg-ink-900/80 backdrop-blur border-b border-gold-500/15 sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg btn-gold flex items-center justify-center"><Sun className="w-5 h-5" /></div>
              <div>
                <p className="font-bold text-white leading-tight">Student Lounge</p>
                <p className="text-xs text-slate-400">Daily questions, challenges, revision and progress</p>
              </div>
            </div>
            <Button variant="secondary" small onClick={() => setShowLounge(false)}>Back to Dashboard</Button>
          </div>
        </header>
        <main className="max-w-6xl mx-auto px-4 py-8 animate-fade-up">
          <StudentLounge identityName={identityStudent?.full_name ?? ""} initialTab={loungeTab} />
        </main>
      </div>
    );
  }

  if (showConnect) {
    return (
      <div className="min-h-screen bg-ink">
        <header className="bg-ink-900/80 backdrop-blur border-b border-gold-500/15 sticky top-0 z-20">
          <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg btn-gold flex items-center justify-center"><MessageCircle className="w-5 h-5" /></div>
              <div>
                <p className="font-bold text-white leading-tight">JAMB SLAYERS Connect</p>
                <p className="text-xs text-slate-400">Messages and groups</p>
              </div>
            </div>
            <Button variant="secondary" small onClick={() => setShowConnect(false)}>Back to Dashboard</Button>
          </div>
        </header>
        <main className="max-w-3xl mx-auto px-4 py-8 animate-fade-up">
          <StudentConnect identityName={identityStudent?.full_name ?? ""} identityPicture={identityStudent?.profile_picture_url ?? null} />
        </main>
      </div>
    );
  }

  if (showPractice) {
    return (
      <div className="min-h-screen bg-ink">
        <header className="bg-ink-900/80 backdrop-blur border-b border-gold-500/15 sticky top-0 z-20">
          <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg btn-gold flex items-center justify-center"><BookOpen className="w-5 h-5" /></div>
              <div>
                <p className="font-bold text-white leading-tight">Practice Centre</p>
                <p className="text-xs text-slate-400">Learn, attempt, improve</p>
              </div>
            </div>
            <Button variant="secondary" small onClick={() => setShowPractice(false)}>Back to Dashboard</Button>
          </div>
        </header>
        <main className="max-w-4xl mx-auto px-4 py-8 animate-fade-up">
          <PracticeCentre />
        </main>
      </div>
    );
  }

  if (showChat && data) {
    return <StudentChat onBack={() => { setShowChat(false); loadData(); }} />;
  }

  if (loading || !data) {
    return <div className="min-h-screen bg-ink flex items-center justify-center"><Spinner /></div>;
  }

  const student = data.student;
  const attemptFor = (mockId: string) => data!.attempts.find((a) => a.mock_id === mockId);

  if (showSettings) {
    return (
      <div className="min-h-screen bg-ink">
        <header className="bg-ink-900/80 backdrop-blur border-b border-gold-500/15 sticky top-0 z-20">
          <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg btn-gold flex items-center justify-center"><GraduationCap className="w-5 h-5" /></div>
              <p className="font-bold text-white">Student Settings</p>
            </div>
            <Button variant="secondary" small onClick={() => setShowSettings(false)}>Back to Dashboard</Button>
          </div>
        </header>
        <main className="max-w-3xl mx-auto px-4 py-8 space-y-5 animate-fade-up">
          <div className="card-premium p-5 flex items-center gap-4">
            <Avatar student={student} size={64} />
            <div>
              <p className="font-semibold text-white">{student.full_name}</p>
              <p className="text-sm text-slate-400">{student.email} • {CATEGORY_LABELS[student.category]}</p>
            </div>
          </div>
          <ProfilePictureSettings
            student={student}
            onUpdated={(url) => setData((d) => d ? { ...d, student: { ...d.student, profile_picture_url: url } } : d)}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ink">
      {/* Top profile bar */}
      <header className="bg-ink-900/85 backdrop-blur border-b border-gold-500/20 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl btn-gold flex items-center justify-center shadow-[0_0_22px_rgba(243,212,124,0.35)]"><GraduationCap className="w-6 h-6" /></div>
            <div>
              <p className="font-black text-white leading-tight tracking-tight">JAMB <span className="text-gold-300">SLAYERS</span></p>
              <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Learn • Practise • Perform • Succeed</p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setShowChat(true)}
              className="relative p-2 rounded-lg text-slate-300 hover:text-gold-soft hover:bg-white/5 transition"
              title="Class chat"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full btn-crimson text-[10px] font-bold flex items-center justify-center px-1">{unreadCount}</span>}
            </button>
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-xl border border-gold-500/25 bg-white/[0.04] pl-1.5 pr-2.5 py-1.5 hover:border-gold-400/60 transition"
              >
                <Avatar student={student} size={32} />
                <span className="hidden sm:block text-left">
                  <span className="block text-sm font-semibold text-white leading-tight max-w-[160px] truncate">{student.full_name}</span>
                  <span className="block text-[11px] text-slate-400 leading-tight">{CATEGORY_LABELS[student.category]}</span>
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl bg-panel border border-gold-500/30 shadow-[0_12px_40px_rgba(0,0,0,0.6)] overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-white/10">
                    <p className="text-sm font-semibold text-white truncate">{student.full_name}</p>
                    <p className="text-xs text-slate-400 truncate">{student.email}</p>
                  </div>
                  <button onClick={() => { setMenuOpen(false); setShowSettings(true); }} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-gold-500/10 hover:text-gold-200 transition">
                    <Settings className="w-4 h-4" /> Profile &amp; Settings
                  </button>
                  <button onClick={onSignOut} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-300 hover:bg-red-500/10 transition">
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-10">
        <StudentDashboard
          student={student}
          attempts={data.attempts}
          mocks={mocks}
          onGoLounge={(tab) => { setLoungeTab(tab ?? "lounge"); setShowLounge(true); }}
          onGoPractice={() => setShowPractice(true)}
          onGoConnect={() => setShowConnect(true)}
          onGoStart={() => document.getElementById("mock-exams")?.scrollIntoView({ behavior: "smooth" })}
        />

        {/* Available mock examinations */}
        <section id="mock-exams" className="scroll-mt-24">
          <div className="flex items-center gap-2 mb-4">
            <BookOpen className="w-5 h-5 text-gold-soft" />
            <h2 className="text-lg font-semibold text-white">Available Mock Examinations</h2>
          </div>

          {startError && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              {startError}
            </div>
          )}

          {mocks.length === 0 ? (
            <EmptyState title="No mock examinations yet" message="Your teacher has not published any mock examinations. Check back later." />
          ) : (
            <div className="space-y-4">
              {mocks.map((mock) => {
                const attempt = attemptFor(mock.id);
                const status = attempt?.status;
                const subjects = (mock.mock_subjects ?? []).filter((s) => s.is_published);
                const schedule = scheduleInfo(mock);
                return (
                  <div key={mock.id} className="card-premium p-6 animate-fade-up">
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div>
                        <h3 className="font-semibold text-white text-lg">{mock.title}</h3>
                        {mock.description && <p className="text-sm text-slate-400 mt-1">{mock.description}</p>}
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        {status === "in_progress" && <Badge tone="amber">In Progress</Badge>}
                        {(status === "submitted" || status === "auto_submitted") && <Badge tone="green">Completed</Badge>}
                        {!status && <Badge tone="gold">Not Started</Badge>}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-slate-300 mb-5">
                      <p><span className="font-medium text-gold-soft">Duration:</span> {mock.duration_minutes} minutes</p>
                      <p><span className="font-medium text-gold-soft">Total questions:</span> 180</p>
                      <div className="sm:col-span-2">
                        <span className="font-medium text-gold-soft">Subjects:</span>{" "}
                        {subjects.length > 0
                          ? subjects.map((s) => `${s.subject} (${s.questions_per_student})`).join(", ")
                          : "Question banks pending"}
                      </div>
                    </div>

                    <div className="bg-white/[0.04] border border-gold-500/15 rounded-lg p-4 mb-5">
                      <p className="text-sm font-medium text-gold-soft mb-2 flex items-center gap-2">
                        <FileText className="w-4 h-4" /> Examination Instructions
                      </p>
                      <ul className="text-sm text-slate-300 space-y-1 list-disc list-inside">
                        <li>Answer all questions within {mock.duration_minutes} minutes.</li>
                        <li>Each question carries equal marks. There is no negative marking.</li>
                        <li>Your answers are saved automatically as you go.</li>
                        <li>Leaving the examination page is recorded. A second confirmed departure submits your exam automatically.</li>
                        <li>Your results are not displayed here. Contact your teacher after submitting.</li>
                      </ul>
                    </div>

                    {schedule?.kind === "upcoming" && (
                      <div className="flex items-center gap-2 text-sm text-gold-soft mb-3 bg-gold-500/10 border border-gold-500/30 rounded-lg px-3 py-2">
                        <Clock className="w-4 h-4" /> Opens {schedule.when}
                      </div>
                    )}
                    {schedule?.kind === "closed" && (
                      <div className="flex items-center gap-2 text-sm text-red-300 mb-3 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
                        <Lock className="w-4 h-4" /> Closed {schedule.when}
                      </div>
                    )}

                    {status === "in_progress" ? (
                      <Button onClick={() => startExam(mock)} disabled={starting === mock.id}>
                        {starting === mock.id ? "Preparing..." : "Resume Examination"}
                      </Button>
                    ) : (status === "submitted" || status === "auto_submitted") ? (
                      <div className="flex items-center gap-2 text-sm text-slate-400">
                        <Lock className="w-4 h-4" /> Examination completed and locked
                      </div>
                    ) : schedule ? (
                      <Button disabled>
                        <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4" /> {schedule.kind === "upcoming" ? "Not yet available" : "No longer available"}</span>
                      </Button>
                    ) : (
                      <Button onClick={() => startExam(mock)} disabled={starting === mock.id || subjects.length === 0}>
                        {starting === mock.id ? "Preparing..." : "Start Mock Examination"}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Notifications + released results */}
        <div className="grid lg:grid-cols-2 gap-6">
          <section>
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-5 h-5 text-gold-soft" />
              <h2 className="text-lg font-semibold text-white">Notifications</h2>
            </div>
            {notifications.length === 0 ? (
              <div className="card-premium p-6 text-sm text-slate-400">
                No notifications from your teacher yet.
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <div key={n.id} className={`rounded-xl border p-4 ${
                    n.kind === "retake" ? "bg-amber-500/5 border-amber-500/30" : "card-premium"
                  }`}>
                    <div className="flex items-center gap-2 mb-1">
                      {n.kind === "retake" && <AlertTriangle className="w-4 h-4 text-amber-300" />}
                      <p className="font-medium text-white text-sm">{n.title}</p>
                    </div>
                    <p className="text-sm text-slate-300">{n.body}</p>
                    <p className="text-xs text-slate-500 mt-2">{new Date(n.created_at).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="flex items-center gap-2 mb-4">
              <ClipboardList className="w-5 h-5 text-gold-soft" />
              <h2 className="text-lg font-semibold text-white">My Results</h2>
            </div>
            <div className="card-premium p-5">
              {data.attempts.some((a) => a.results_released) ? (
                <div className="space-y-3">
                  {data.attempts.filter((a) => a.results_released).map((attempt) => {
                    const mock = mocks.find((item) => item.id === attempt.mock_id);
                    return (
                      <div key={attempt.id}>
                        <div className="flex items-center justify-between gap-3 rounded-lg bg-gold-500/10 border border-gold-500/30 px-3 py-2.5">
                          <div>
                            <p className="text-sm font-medium text-white">{mock?.title ?? "Mock examination"}</p>
                            <p className="text-xs text-slate-400">Result released by your teacher</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-gold-soft whitespace-nowrap">{attempt.total_score ?? 0} / {attempt.total_questions}</p>
                            {attempt.jamb_score !== undefined && attempt.jamb_score !== null && (
                              <p className="text-sm font-semibold text-white">JAMB Score: {attempt.jamb_score} / 400</p>
                            )}
                            {attempt.percentage !== undefined && <p className="text-xs text-slate-300">{attempt.percentage ?? 0}%</p>}
                            {attempt.rank !== undefined && <p className="text-xs text-slate-300">Position: {attempt.rank ?? "-"}</p>}
                          </div>
                        </div>
                        {attempt.subject_stats && <div className="mt-2 grid grid-cols-2 gap-1 text-xs text-slate-300">{Object.entries(attempt.subject_stats).map(([subject, stat]) => <span key={subject}>{subject}: {stat.correct}/{stat.total}</span>)}</div>}
                        {attempt.winner_poster_available === true && (
                          <button
                            onClick={() => setPosterAttemptId(attempt.id)}
                            className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-lg border border-gold-500/40 bg-gold-500/10 px-3 py-2 text-xs font-bold uppercase tracking-wide text-gold-soft hover:bg-gold-500/20 transition"
                          >
                            <Trophy className="w-4 h-4" /> View Winner Poster (PNG)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="w-4 h-4 text-slate-400" />
                    <p className="text-sm font-medium text-white">Results pending release</p>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Your teacher has not released a result for you yet. Scores, percentages, corrections
                    and answers stay hidden until your teacher releases each result.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      <WinnerPosterModal
        info={(() => {
          if (!posterAttemptId) return null;
          const attempt = data.attempts.find((a) => a.id === posterAttemptId);
          const mock = attempt ? mocks.find((m) => m.id === attempt.mock_id) : undefined;
          if (!attempt || !student || attempt.winner_poster_available !== true) return null;
          return {
            name: student.full_name,
            regNumber: "JS-" + String(student.id ?? "").replace(/-/g, "").slice(0, 8).toUpperCase(),
            pictureUrl: student.profile_picture_url ?? null,
            mockTitle: mock?.title ?? "Mock Examination",
            category: student.category,
            examDate: attempt.submitted_at ?? attempt.started_at,
            durationMinutes: mock?.duration_minutes ?? 120,
            score: attempt.total_score ?? 0,
            totalQuestions: attempt.total_questions ?? 0,
            jambScore: attempt.jamb_score ?? null,
            percentage: attempt.percentage ?? 0,
            timeUsed: formatDuration(attempt.duration_seconds),
            position: 1,
          };
        })()}
        open={!!posterAttemptId}
        onClose={() => setPosterAttemptId(null)}
      />
    </div>
  );
}
