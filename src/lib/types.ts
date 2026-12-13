export type Category = "medicine" | "engineering";

export const CATEGORY_LABELS: Record<Category, string> = {
  medicine: "Medicine and Surgery",
  engineering: "Engineering",
};

export const CATEGORY_SUBJECTS: Record<Category, string[]> = {
  medicine: ["English Language", "Biology", "Chemistry", "Physics"],
  engineering: ["English Language", "Mathematics", "Chemistry", "Physics"],
};

export const SUBJECT_QUESTION_COUNTS: Record<string, number> = {
  "English Language": 60,
  Biology: 40,
  Chemistry: 40,
  Physics: 40,
  Mathematics: 40,
};

export interface Student {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  pin: string;
  category: Category;
  profile_picture_url?: string | null;
  created_at: string;
}

export interface Mock {
  id: string;
  title: string;
  category: "medicine" | "engineering" | "both";
  description: string | null;
  duration_minutes: number;
  start_date: string | null;
  close_date: string | null;
  is_published: boolean;
  retake_enabled?: boolean;
  /** Server-computed: false when the mock's schedule window hasn't opened / has closed. */
  available?: boolean;
  created_at: string;
  mock_subjects?: MockSubject[];
}

export interface MockSubject {
  id: string;
  mock_id: string;
  subject: string;
  capacity: number;
  questions_per_student: number;
  is_published: boolean;
}

export interface Question {
  id: string;
  mock_subject_id: string;
  question_number: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: "A" | "B" | "C" | "D";
  explanation: string | null;
}

export interface ExamPin {
  id: string;
  pin: string;
  mock_id: string | null;
  is_used: boolean;
  used_by: string | null;
  created_at: string;
  mocks?: { title: string } | null;
  students?: { full_name: string; email: string } | null;
}

export interface Attempt {
  id: string;
  mock_id: string;
  status: "in_progress" | "submitted" | "auto_submitted";
  started_at: string;
  submitted_at: string | null;
  auto_submitted: boolean;
  total_questions: number;
  duration_seconds: number | null;
}

export interface StudentAttempt extends Attempt {
  mock_title?: string;
  results_released: boolean;
  winner_poster_available?: boolean;
  total_score?: number | null;
  jamb_score?: number | null;
  percentage?: number | null;
  rank?: number | null;
  subject_stats?: Record<string, { total: number; correct: number; answered: number }>;
}

export interface Notification {
  id: string;
  student_id: string | null;
  mock_id: string | null;
  title: string;
  body: string;
  kind: "info" | "retake" | "reminder" | "announcement";
  created_at: string;
}

export interface ChatMessage {
  id: string;
  student_id: string | null;
  sender_role: "teacher" | "student";
  sender_student_id: string | null;
  body: string;
  reply_to: string | null;
  created_at: string;
  students?: { full_name: string } | null;
  views?: Array<{ message_id: string; student_id: string; viewed_at: string; students?: { full_name: string } | null }>;
}

export interface ExamQuestion {
  id: string;
  order: number;
  subject: string;
  question_text: string;
  options: { A: string; B: string; C: string; D: string };
  selected: "A" | "B" | "C" | "D" | null;
}

export interface TeacherResult {
  id: string;
  student_id: string;
  mock_id: string;
  status: string;
  started_at: string;
  submitted_at: string | null;
  duration_seconds: number | null;
  auto_submitted: boolean;
  total_questions: number;
  correct_count: number | null;
  total_score: number | null;
  jamb_score?: number | null;
  percentage: number | null;
  results_released: boolean;
  results_show_rank: boolean;
  results_show_percentage: boolean;
  results_show_breakdown: boolean;
  students: { id: string; full_name: string; email: string; phone: string; category: string; profile_picture_url?: string | null };
  mocks: { title: string } | null;
  position?: number;
}

export interface AttemptDetailRow {
  question_order: number;
  option_order: string;
  correct_option: string;
  selected_option: string | null;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  explanation: string | null;
  subject: string;
}

export interface ParsedQuestion {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: "A" | "B" | "C" | "D";
  explanation: string | null;
  _error?: string;
  _id: string;
}
