const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export async function callFunction<T>(
  name: "teacher_api" | "student_exam_api",
  route: string,
  body: Record<string, unknown> = {},
  token?: string,
  keepalive = false
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token ?? ANON_KEY}`,
  };
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${name}/${route}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    keepalive,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data && typeof data === "object" && "error" in data && data.error)) {
    throw new Error(typeof data?.error === "string" ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}
