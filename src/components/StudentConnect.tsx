import { useCallback, useEffect, useRef, useState } from "react";
import { Send, MessageCircle, Users, ArrowLeft, Flag, ShieldAlert, Loader2 } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { callFunction } from "../lib/api";
import { Avatar } from "./StudentSettings";
import { Button, EmptyState, Modal, Spinner } from "./ui";

interface ConnectGroup {
  id: string;
  name: string;
  description: string | null;
  subject: string | null;
}

interface ConnectMessage {
  id: string;
  sender_role: "teacher" | "student";
  sender_student_id: string | null;
  body: string;
  reply_to: string | null;
  created_at: string;
  students?: { full_name: string; profile_picture_url: string | null } | null;
}

interface ThreadTarget {
  kind: "private" | "group";
  id: string;
  title: string;
  subtitle: string;
}

function initials(name: string): string {
  return name.split(" ").map((p) => p.charAt(0)).slice(0, 2).join("").toUpperCase();
}

function timeLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function Thread({
  target,
  identityName,
  onBack,
}: {
  target: ThreadTarget;
  identityName: string;
  onBack: () => void;
}) {
  const [messages, setMessages] = useState<ConnectMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState<ConnectMessage | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportDone, setReportDone] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const pollRef = useRef<number | null>(null);

  const getToken = useCallback(async () => {
    const s = await supabase.auth.getSession();
    return s.data.session?.access_token;
  }, []);

  const load = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await callFunction<{ messages: ConnectMessage[] }>(
        "student_exam_api", "connect_messages",
        target.kind === "group" ? { group_id: target.id } : { conversation_id: target.id },
        token
      );
      setMessages(res.messages ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load messages");
    }
  }, [getToken, target]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    pollRef.current = window.setInterval(load, 8000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [load]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages?.length]);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) return;
      await callFunction("student_exam_api", "connect_send",
        target.kind === "group" ? { group_id: target.id, body } : { conversation_id: target.id, body }, token);
      setDraft("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send message");
    }
    setSending(false);
  };

  const submitReport = async () => {
    if (!reportOpen || !reportReason.trim()) return;
    try {
      const token = await getToken();
      if (!token) return;
      await callFunction("student_exam_api", "connect_report", { message_id: reportOpen.id, reason: reportReason.trim() }, token);
      setReportDone(true);
      setReportReason("");
    } catch {
      setError("Could not submit the report");
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] min-h-[420px]">
      <div className="flex items-center gap-3 pb-3 border-b border-gold-500/15">
        <button onClick={onBack} className="p-2 rounded-lg text-slate-400 hover:text-gold-soft hover:bg-white/5"><ArrowLeft className="w-5 h-5" /></button>
        <div className="w-9 h-9 rounded-lg btn-gold flex items-center justify-center">
          {target.kind === "group" ? <Users className="w-4.5 h-4.5" /> : <MessageCircle className="w-4.5 h-4.5" />}
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-white truncate">{target.title}</p>
          <p className="text-xs text-slate-400 truncate">{target.subtitle}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-4 space-y-3">
        {messages === null ? <Spinner /> : messages.length === 0 ? (
          <EmptyState title="No messages yet" message="Say hello to start the conversation." />
        ) : (
          messages.map((m) => {
            const mine = m.sender_role === "student" && m.sender_student_id && m.students?.full_name === identityName;
            const senderName = m.sender_role === "teacher" ? "Teacher" : m.students?.full_name ?? "Student";
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 ${mine ? "btn-gold rounded-br-sm" : "bg-white/[0.07] text-slate-100 rounded-bl-sm border border-white/10"}`}>
                  {!mine && <p className="text-xs font-semibold text-gold-soft mb-0.5">{senderName}</p>}
                  <p className="text-sm whitespace-pre-wrap break-words">{m.body}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <p className={`text-[10px] ${mine ? "text-ink-900/60" : "text-slate-500"}`}>{timeLabel(m.created_at)}</p>
                    {!mine && (
                      <button onClick={() => { setReportOpen(m); setReportDone(false); }} className="text-[10px] text-slate-500 hover:text-red-300 flex items-center gap-0.5">
                        <Flag className="w-3 h-3" /> Report
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-3 py-2 text-xs text-red-300 mb-2">{error}</div>}

      <div className="flex items-center gap-2 pt-3 border-t border-gold-500/15">
        <input
          className="input-dark flex-1"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
          placeholder="Type a message..."
          maxLength={2000}
        />
        <button onClick={send} disabled={sending || !draft.trim()} className="btn-gold w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40 shrink-0">
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </div>

      <Modal open={!!reportOpen} onClose={() => setReportOpen(null)} title="Report Message">
        {reportDone ? (
          <div className="text-center py-4">
            <ShieldAlert className="w-10 h-10 text-emerald-300 mx-auto mb-3" />
            <p className="text-slate-200 mb-4">Thank you. Your report was sent to your teacher for review.</p>
            <Button onClick={() => { setReportOpen(null); setReportDone(false); }}>Close</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-slate-300 bg-white/[0.05] rounded-lg p-3 border border-white/10">"{reportOpen?.body.slice(0, 140)}"</p>
            <textarea className="input-dark w-full" rows={3} value={reportReason} onChange={(e) => setReportReason(e.target.value)} placeholder="Why are you reporting this message?" />
            <div className="flex justify-end gap-3">
              <Button variant="secondary" onClick={() => setReportOpen(null)}>Cancel</Button>
              <Button variant="danger" disabled={!reportReason.trim()} onClick={submitReport}>Submit Report</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function StudentConnect({ identityName, identityPicture }: { identityName: string; identityPicture: string | null }) {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [groups, setGroups] = useState<ConnectGroup[]>([]);
  const [target, setTarget] = useState<ThreadTarget | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const session = await supabase.auth.getSession();
        const token = session.data.session?.access_token;
        if (!token) return;
        const res = await callFunction<{ conversation_id: string | null; groups: ConnectGroup[] }>("student_exam_api", "connect_overview", {}, token);
        setConversationId(res.conversation_id);
        setGroups(res.groups ?? []);
      } catch {
        setError("Could not load your conversations. Try again.");
      }
    })();
  }, []);

  if (target) {
    return <Thread target={target} identityName={identityName} onBack={() => setTarget(null)} />;
  }

  return (
    <div className="space-y-4">
      {error && <div className="rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-300">{error}</div>}

      {conversationId && (
        <div className="card-premium p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg btn-gold flex items-center justify-center shrink-0"><MessageCircle className="w-5 h-5" /></div>
            <div className="min-w-0">
              <p className="font-semibold text-white">Your Teacher</p>
              <p className="text-xs text-slate-400">Private conversation — only you and your teacher can read it</p>
            </div>
          </div>
          <Button small onClick={() => setTarget({ kind: "private", id: conversationId, title: "Your Teacher", subtitle: "Private conversation" })}>Open</Button>
        </div>
      )}

      <p className="text-xs font-semibold text-gold-500/70 uppercase tracking-wider px-1">Your Groups</p>
      {groups.length === 0 ? (
        <EmptyState title="No groups yet" message="Your teacher will add you to subject discussion groups. They will appear here." />
      ) : (
        <div className="space-y-3">
          {groups.map((g) => (
            <div key={g.id} className="card-premium p-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-lg bg-white/[0.06] border border-gold-500/25 flex items-center justify-center shrink-0"><Users className="w-5 h-5 text-gold-soft" /></div>
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">{g.name}</p>
                  <p className="text-xs text-slate-400 truncate">{g.description || g.subject || "Discussion group"}</p>
                </div>
              </div>
              <Button variant="secondary" small onClick={() => setTarget({ kind: "group", id: g.id, title: g.name, subtitle: g.description || g.subject || "Discussion group" })}>Open</Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export { initials };
