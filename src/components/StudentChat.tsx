import { useEffect, useState, useCallback, useRef } from "react";
import { ArrowLeft, Send, MessageCircle } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { callFunction } from "../lib/api";
import { Button, Spinner } from "./ui";
import type { ChatMessage } from "../lib/types";

export function StudentChat({ onBack }: { onBack: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      const chat = await callFunction<{ messages: ChatMessage[] }>("student_exam_api", "list_chat", {}, token);
      setMessages(chat.messages);
    } catch (err) {
      console.error(err);
      setMessages((current) => current ?? []);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages?.length]);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      if (!token) return;
      const result = await callFunction<{ message: ChatMessage }>("student_exam_api", "send_chat", { body, reply_to: replyTo?.id ?? null }, token);
      setMessages((current) => [...(current ?? []), result.message]);
      setDraft("");
      setReplyTo(null);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-ink flex flex-col">
      <header className="bg-ink-900/85 backdrop-blur border-b border-gold-500/20 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={onBack} className="p-2 rounded-lg hover:bg-white/10 text-slate-300 hover:text-gold-soft transition" aria-label="Back to dashboard">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-9 h-9 rounded-full btn-gold flex items-center justify-center">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="font-semibold text-white text-sm">Class Chat</p>
            <p className="text-xs text-slate-400">Messages with your teacher and classmates</p>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-6 overflow-y-auto">
        {messages === null ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-16">No messages yet. Say hello to your classmates or write to your teacher.</p>
        ) : (
          <div className="space-y-3">
            {messages.map((message) => {
              const mine = message.sender_role === "student";
              return (
                <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 ${
                    message.sender_role === "teacher" ? "btn-crimson text-white" : mine ? "btn-gold" : "card-premium text-slate-100"
                  }`}>
                    <p className="text-xs font-semibold opacity-90 mb-0.5">
                      {message.sender_role === "teacher" ? "Teacher" : message.students?.full_name ?? "Student"}
                    </p>
                    <p className="text-sm whitespace-pre-wrap break-words">{message.body}</p>
                    <div className="flex items-center justify-between gap-3 mt-1">
                      <span className="text-[10px] opacity-60">{new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                      {message.sender_role === "teacher" && (
                        <button onClick={() => setReplyTo(message)} className="text-[11px] underline opacity-80 hover:opacity-100">Reply</button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </main>

      <footer className="bg-ink-900/90 backdrop-blur border-t border-gold-500/20 sticky bottom-0">
        <div className="max-w-3xl mx-auto px-4 py-3">
          {replyTo && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-gold-500/10 border border-gold-500/30 px-3 py-2 text-xs text-gold-soft">
              <span className="truncate">Replying to teacher message</span>
              <button onClick={() => setReplyTo(null)} className="font-medium hover:underline shrink-0 ml-3">Cancel</button>
            </div>
          )}
          <div className="flex gap-2">
            <input
              className="input-dark min-w-0 flex-1 rounded-full px-4 py-2.5"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") send(); }}
              placeholder={replyTo ? "Write your reply..." : "Write a message..."}
              maxLength={2000}
            />
            <button onClick={send} disabled={sending || !draft.trim()} className="rounded-full btn-crimson px-4 disabled:opacity-50" aria-label="Send message">
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
