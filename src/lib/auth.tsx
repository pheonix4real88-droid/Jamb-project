import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "./supabaseClient";
import type { Student } from "./types";

type Session =
  | { role: "none" }
  | { role: "teacher" }
  | { role: "student"; student: Student; userId: string };

interface AuthCtx {
  session: Session;
  loading: boolean;
  setTeacher: () => void;
  setStudent: (student: Student, userId: string) => void;
  signOut: () => void;
}

const Ctx = createContext<AuthCtx>({
  session: { role: "none" },
  loading: true,
  setTeacher: () => {},
  setStudent: () => {},
  signOut: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ role: "none" });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restore = async () => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (user) {
        const { data: studentRow } = await supabase
          .from("students")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        if (studentRow) {
          setSession({ role: "student", student: studentRow as Student, userId: user.id });
        } else {
          await supabase.auth.signOut();
        }
      }
      setLoading(false);
    };
    restore();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!s) setSession({ role: "none" });
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const value: AuthCtx = {
    session,
    loading,
    setTeacher: () => setSession({ role: "teacher" }),
    setStudent: (student, userId) => setSession({ role: "student", student, userId }),
    signOut: () => {
      supabase.auth.signOut();
      setSession({ role: "none" });
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
