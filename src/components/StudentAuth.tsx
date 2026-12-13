import { useState } from "react";
import { GraduationCap, ArrowLeft } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { callFunction } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Field, inputClass, Button, Spinner } from "./ui";
import { CATEGORY_LABELS, type Category } from "../lib/types";

export function StudentAuth({ onBack }: { onBack: () => void }) {
  const { setStudent } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // login
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // register
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [category, setCategory] = useState<Category>("medicine");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { data, error: err } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });
    if (err || !data.user) {
      setError(err?.message ?? "Sign in failed");
      setBusy(false);
      return;
    }
    const { data: studentRow } = await supabase
      .from("students")
      .select("*")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (!studentRow) {
      await supabase.auth.signOut();
      setError("No student profile found for this account.");
      setBusy(false);
      return;
    }
    setStudent(studentRow as any, data.user.id);
    setBusy(false);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) { setError("Passwords do not match"); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await callFunction("student_exam_api", "register", {
        full_name: fullName, email: normalizedEmail, phone, pin, category, password,
      });
      const { data, error: err } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
      if (err || !data.user) {
        setMode("login");
        setError("Account created. Please sign in with your email and password.");
        setBusy(false);
        return;
      }
      const { data: studentRow } = await supabase
        .from("students")
        .select("*")
        .eq("user_id", data.user.id)
        .maybeSingle();
      if (studentRow) setStudent(studentRow as any, data.user.id);
      else {
        setMode("login");
        setError("Account created. Please sign in with your email and password.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    }
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-ink text-white">
      <div className="max-w-md mx-auto px-4 py-10">
        <button onClick={onBack} className="flex items-center gap-2 text-slate-400 hover:text-gold-soft transition mb-6 text-sm">
          <ArrowLeft className="w-4 h-4" /> Back to home
        </button>

        <div className="flex items-center gap-3 mb-8">
          <div className="w-11 h-11 rounded-lg btn-gold flex items-center justify-center">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <p className="font-bold text-lg leading-tight">JAMB SLAYERS</p>
            <p className="text-xs text-slate-400">Student Portal</p>
          </div>
        </div>

        <div className="card-premium rounded-2xl p-6">
          <div className="flex gap-2 mb-6 p-1 bg-ink-900 rounded-lg">
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                onClick={() => { setMode(m); setError(null); }}
                className={`flex-1 py-2 rounded-md text-sm font-medium transition ${
                  mode === m ? "btn-gold" : "text-slate-400 hover:text-white"
                }`}
              >
                {m === "login" ? "Sign In" : "Register"}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              {error}
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <span className="block text-sm font-medium text-slate-300 mb-1">Email</span>
                <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)}
                  className="input-dark w-full px-3 py-2.5" />
              </div>
              <div>
                <span className="block text-sm font-medium text-slate-300 mb-1">Password</span>
                <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)}
                  className="input-dark w-full px-3 py-2.5" />
              </div>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? <Spinner /> : "Sign In"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <span className="block text-sm font-medium text-slate-300 mb-1">Full Name</span>
                <input required value={fullName} onChange={(e) => setFullName(e.target.value)}
                  className="input-dark w-full px-3 py-2.5" />
              </div>
              <div>
                <span className="block text-sm font-medium text-slate-300 mb-1">Email Address</span>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                  className="input-dark w-full px-3 py-2.5" />
              </div>
              <div>
                <span className="block text-sm font-medium text-slate-300 mb-1">Phone Number</span>
                <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)}
                  className="input-dark w-full px-3 py-2.5" />
              </div>
              <div>
                <span className="block text-sm font-medium text-slate-300 mb-1">Examination PIN</span>
                <input required placeholder="e.g. 1234-5678" value={pin} onChange={(e) => setPin(e.target.value)}
                  className="input-dark w-full px-3 py-2.5" />
                <span className="block text-xs text-slate-500 mt-1">Collect your PIN from your teacher. Each PIN works once.</span>
              </div>
              <div>
                <span className="block text-sm font-medium text-slate-300 mb-1">Course Category</span>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => (
                    <button type="button" key={c} onClick={() => setCategory(c)}
                      className={`px-3 py-2.5 rounded-lg text-sm font-medium border transition ${
                        category === c
                          ? "btn-gold border-transparent"
                          : "bg-white/[0.05] text-slate-300 border-white/10 hover:border-gold-500/40"
                      }`}
                    >
                      {CATEGORY_LABELS[c]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-sm font-medium text-slate-300 mb-1">Password</span>
                  <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                    className="input-dark w-full px-3 py-2.5" />
                </div>
                <div>
                  <span className="block text-sm font-medium text-slate-300 mb-1">Confirm</span>
                  <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                    className="input-dark w-full px-3 py-2.5" />
                </div>
              </div>
              <div className="text-xs text-slate-300 bg-ink-900 rounded-lg p-3 border border-gold-500/20">
                Your subjects: {CATEGORY_LABELS[category]} - English Language + 3 subject combinations.
              </div>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? <Spinner /> : "Create Account"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
