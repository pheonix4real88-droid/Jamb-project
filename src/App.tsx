import { useState } from "react";
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck, Sparkles, Trophy, Users, Zap } from "lucide-react";
import { TeacherLogin } from "./components/teacher/TeacherLogin";
import { AuthProvider, useAuth } from "./lib/auth";
import { useAndroidBack } from "./lib/native";
import { StudentAuth } from "./components/StudentAuth";
import { StudentPortal } from "./components/StudentPortal";
import { TeacherPortal } from "./components/teacher/TeacherPortal";
import { Spinner } from "./components/ui";

function Landing({ onStudent, onTeacher }: { onStudent: () => void; onTeacher: () => void }) {
  return (
    <div className="min-h-screen overflow-hidden bg-ink text-white">
      <header className="relative border-b border-gold-500/30 bg-black/80">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold-300 to-transparent shadow-[0_0_18px_#f3d47c]" />
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-8">
          <div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-xl btn-gold shadow-[0_0_28px_rgba(243,212,124,0.4)]"><GraduationCap className="h-7 w-7" /></div><div><p className="text-xl font-black tracking-tight text-white">JAMB <span className="text-gold-300">SLAYERS</span></p><p className="text-xs uppercase tracking-[0.25em] text-slate-400">CBT Mock Examination Platform</p></div></div>
          <div className="hidden items-center gap-2 text-sm text-slate-300 sm:flex"><Sparkles className="h-4 w-4 text-gold-300" /> Learn • Practise • Perform • Succeed</div>
        </div>
      </header>

      <main>
        <section className="relative mx-auto max-w-7xl px-4 pb-14 pt-14 sm:px-8 sm:pt-20">
          <div className="absolute -right-40 top-0 h-96 w-96 rounded-full bg-gold-400/20 blur-3xl" /><div className="absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-red-500/20 blur-3xl" />
          <div className="relative grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
            <div><p className="mb-4 inline-flex items-center gap-2 rounded-full border border-red-400/40 bg-red-500/10 px-4 py-2 text-sm font-bold uppercase tracking-[0.18em] text-red-200"><Zap className="h-4 w-4 text-gold-300" /> Your Success, Our Priority</p><h1 className="max-w-3xl text-5xl font-black leading-[0.98] sm:text-7xl">Prepare. <span className="text-gold-300 drop-shadow-[0_0_18px_rgba(243,212,124,0.45)]">Practise.</span><br /><span className="text-red-400">Excel.</span></h1><p className="mt-7 max-w-xl text-lg leading-relaxed text-slate-300">A secure, premium JAMB CBT experience built to help students perform under real examination conditions.</p><div className="mt-8 flex flex-wrap gap-3"><button onClick={onStudent} className="btn-gold inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-base font-black">Student Portal <ArrowRight className="h-5 w-5" /></button><button onClick={onTeacher} className="btn-crimson inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-base font-black">Teacher Portal <ArrowRight className="h-5 w-5" /></button></div></div>
            <div className="relative grid gap-4 sm:grid-cols-2"><div className="card-premium border-gold-400/50 bg-gradient-to-br from-gold-500/25 to-black p-6 shadow-[0_0_38px_rgba(212,169,52,0.18)]"><Trophy className="mb-5 h-9 w-9 text-gold-300" /><p className="text-2xl font-black text-white">180</p><p className="mt-1 text-sm text-slate-300">Realistic CBT questions</p></div><div className="card-premium border-red-400/50 bg-gradient-to-br from-red-500/25 to-black p-6 shadow-[0_0_38px_rgba(225,29,51,0.18)] sm:mt-10"><ShieldCheck className="mb-5 h-9 w-9 text-red-300" /><p className="text-2xl font-black text-white">Secure</p><p className="mt-1 text-sm text-slate-300">Timed, randomized and monitored</p></div><div className="card-premium col-span-full border-white/15 bg-white/[0.04] p-5"><p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-300">Built for serious preparation</p><p className="mt-2 text-lg font-semibold text-white">Automatic answer saving · Two-exit protection · Teacher-controlled results</p></div></div>
          </div>
        </section>

        <section className="border-y border-gold-500/25 bg-black/50 px-4 py-12 sm:px-8"><div className="mx-auto max-w-7xl"><div className="mb-7 text-center"><p className="text-sm font-bold uppercase tracking-[0.25em] text-gold-300">One platform. Every advantage.</p><h2 className="mt-2 text-3xl font-black text-white">Everything you need to move ahead.</h2></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[[BookOpen,"Practice Centre","Take focused practice tests and improve."],[Trophy,"Challenges","Compete, learn and stay consistent."],[Users,"JAMB SLAYERS Connect","Chat, discuss and learn together."],[BarChartIcon,"Performance Tracker","See your growth and focus your revision."]].map(([Icon,title,desc]) => { const FeatureIcon = Icon as typeof BookOpen; return <div key={String(title)} className="card-premium p-5 text-center transition hover:-translate-y-1 hover:border-gold-300/70"><div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-gold-300 to-red-500 text-black shadow-[0_0_24px_rgba(243,212,124,0.28)]"><FeatureIcon className="h-6 w-6" /></div><p className="font-black text-white">{String(title)}</p><p className="mt-2 text-sm text-slate-400">{String(desc)}</p></div>;})}</div></div></section>
      </main>
      <footer className="border-t border-gold-500/20 px-4 py-6 text-center text-sm text-slate-500">JAMB SLAYERS · Learn • Practise • Perform • Succeed</footer>
    </div>
  );
}

function BarChartIcon({ className }: { className?: string }) { return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19V5m0 14h16M8 16v-4m4 4V8m4 8V3" /></svg>; }

function Router() {
  const { session, loading, signOut } = useAuth();
  const [showStudentAuth, setShowStudentAuth] = useState(false);
  const [showTeacherLogin, setShowTeacherLogin] = useState(false);

  // Landing / login screens: Android back returns to the landing page; the
  // landing itself lets the press fall through so the app can exit.
  useAndroidBack(() => {
    if (session.role !== "none" || loading) return false;
    if (showTeacherLogin) { setShowTeacherLogin(false); return true; }
    if (showStudentAuth) { setShowStudentAuth(false); return true; }
    return false;
  });

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-ink"><Spinner /></div>;
  if (session.role === "teacher") return <TeacherPortal onSignOut={signOut} />;
  if (session.role === "student") return <StudentPortal onSignOut={signOut} />;
  if (showTeacherLogin) return <TeacherLogin onBack={() => setShowTeacherLogin(false)} />;
  return showStudentAuth ? <StudentAuth onBack={() => setShowStudentAuth(false)} /> : <Landing onStudent={() => setShowStudentAuth(true)} onTeacher={() => setShowTeacherLogin(true)} />;
}

export default function App() { return <AuthProvider><Router /></AuthProvider>; }
