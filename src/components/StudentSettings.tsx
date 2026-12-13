import { useRef, useState } from "react";
import { Camera, Trash2, Upload } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { Button, Field } from "./ui";
import type { Student } from "../lib/types";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

/** Circular avatar with initials fallback — used across dashboards, leaderboards and reports. */
export function Avatar({ student, size = 56, className = "" }: { student: Pick<Student, "full_name" | "profile_picture_url">; size?: number; className?: string }) {
  const initials = student.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");
  if (student.profile_picture_url) {
    return (
      <img
        src={student.profile_picture_url}
        alt={student.full_name}
        className={`rounded-full object-cover border-2 border-gold-500/60 ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className={`rounded-full bg-gradient-to-br from-[#2a2415] to-[#171a29] border-2 border-gold-500/60 flex items-center justify-center text-gold-soft font-bold ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials || "?"}
    </div>
  );
}

export function ProfilePictureSettings({ student, onUpdated }: { student: Student; onUpdated: (url: string | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setError(null);
    setMessage(null);
    if (!ALLOWED.includes(file.type)) { setError("Please choose a JPG, PNG or WebP image."); return; }
    if (file.size > MAX_BYTES) { setError("Image is too large. Maximum size is 2 MB."); return; }
    setBusy(true);
    try {
      // Storage policies only allow files under a folder named after the
      // signed-in user's auth ID, not the students-table row ID.
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) throw new Error("Please sign in again to upload a picture.");
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${userData.user.id}/profile.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("student-profile-pictures")
        .upload(path, file, { upsert: true, contentType: file.type });
      if (upErr) throw upErr;
      const { error: dbErr } = await supabase
        .from("students")
        .update({ profile_picture_url: path })
        .eq("id", student.id);
      if (dbErr) throw dbErr;
      // fetch a short-lived signed URL for immediate display
      const { data: signed } = await supabase.storage.from("student-profile-pictures").createSignedUrl(path, 3600);
      setMessage("Profile picture updated.");
      onUpdated(signed?.signedUrl ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload the picture.");
    }
    setBusy(false);
  };

  const remove = async () => {
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (userErr || !userData.user) throw new Error("Please sign in again to remove your picture.");
      await supabase.storage.from("student-profile-pictures").remove([
        `${userData.user.id}/profile.jpg`,
        `${userData.user.id}/profile.png`,
        `${userData.user.id}/profile.webp`,
      ]);
      const { error: dbErr } = await supabase
        .from("students")
        .update({ profile_picture_url: null })
        .eq("id", student.id);
      if (dbErr) throw dbErr;
      setMessage("Profile picture removed.");
      onUpdated(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the picture.");
    }
    setBusy(false);
  };

  return (
    <div className="card-premium p-5">
      <p className="text-sm font-semibold text-white mb-1 flex items-center gap-2"><Camera className="w-4 h-4 text-gold-soft" /> Profile Picture (optional)</p>
      <p className="text-xs text-slate-400 mb-4">Add a photo so your teacher can recognise you on leaderboards and result reports. JPG, PNG or WebP up to 2 MB.</p>
      <div className="flex items-center gap-4 flex-wrap">
        <Avatar student={student} size={64} />
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload(file);
            e.target.value = "";
          }}
        />
        <Button small variant="secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
          <span className="inline-flex items-center gap-1.5"><Upload className="w-3.5 h-3.5" /> {student.profile_picture_url ? "Change picture" : "Upload picture"}</span>
        </Button>
        {student.profile_picture_url && (
          <Button small variant="danger" disabled={busy} onClick={remove}>
            <span className="inline-flex items-center gap-1.5"><Trash2 className="w-3.5 h-3.5" /> Remove</span>
          </Button>
        )}
      </div>
      {message && <p className="text-xs text-emerald-300 mt-3">{message}</p>}
      {error && <p className="text-xs text-red-300 mt-3">{error}</p>}
    </div>
  );
}
