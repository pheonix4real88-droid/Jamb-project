import type { ParsedQuestion } from "./types";

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export interface ParseResult {
  questions: ParsedQuestion[];
  errors: string[];
}

/**
 * Parses bulk-pasted questions. Supported formats:
 *
 *   1. What is the capital of Nigeria?
 *   A. Lagos
 *   B. Abuja
 *   C. Kano
 *   D. Ibadan
 *   Answer: B
 *   Explanation: Abuja became the capital in 1991 (optional)
 */
export function parseBulkQuestions(raw: string): ParseResult {
  const errors: string[] = [];
  const questions: ParsedQuestion[] = [];

  // Normalise line endings and split
  const lines = raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n");

  interface Block {
    lines: string[];
  }
  const blocks: Block[] = [];
  let current: Block | null = null;

  const questionStart = /^\s*(?:\(?\d{1,3}\)?[.)]\s+|(?:Q(?:uestion)?\s*\d{1,3}[.:)]\s+))/i;
  const optionLine = /^\s*\(?([A-Da-d])[).]\s+(.+)/;
  const answerLine = /^\s*(?:Answer|Ans|Correct(?:\s+Answer)?)\s*[:\-]?\s*([A-Da-d])\s*\.?\s*$/i;
  const explanationLine = /^\s*(?:Explanation|Explain|Why)\s*[:\-]?\s*(.+)/i;

  for (const line of lines) {
    if (questionStart.test(line) && !optionLine.test(line)) {
      current = { lines: [line] };
      blocks.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }

  let num = 0;
  for (const block of blocks) {
    num++;
    const text: string[] = [];
    const opts: Record<string, string> = {};
    let answer: string | null = null;
    let explanation: string | null = null;
    let currentOption: string | null = null;

    for (const line of block.lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const ansMatch = trimmed.match(answerLine);
      if (ansMatch) { answer = ansMatch[1].toUpperCase(); continue; }

      const explMatch = trimmed.match(explanationLine);
      if (explMatch && !currentOption) { explanation = explMatch[1].trim(); continue; }

      const optMatch = trimmed.match(optionLine);
      if (optMatch && !answer) {
        const letter = optMatch[1].toUpperCase();
        currentOption = letter;
        opts[letter] = optMatch[2].trim();
        continue;
      }

      if (currentOption && !answer) {
        opts[currentOption] += " " + trimmed;
      } else {
        text.push(trimmed.replace(questionStart, ""));
      }
    }

    const qid = `q_${num}_${Math.random().toString(36).slice(2, 8)}`;
    const qText = text.join(" ").trim();

    if (!qText) { errors.push(`Question ${num}: missing question text`); continue; }

    const missing = OPTION_LETTERS.filter((l) => !opts[l] || !opts[l].trim());
    if (missing.length > 0) {
      errors.push(`Question ${num}: missing option ${missing.join(", ")}`);
      questions.push({
        _id: qid, _error: `Missing option ${missing.join(", ")}`,
        question_text: qText,
        option_a: opts.A ?? "", option_b: opts.B ?? "", option_c: opts.C ?? "", option_d: opts.D ?? "",
        correct_option: (answer as "A"|"B"|"C"|"D") ?? "A", explanation,
      });
      continue;
    }

    if (!answer) {
      errors.push(`Question ${num}: no correct answer specified`);
      questions.push({
        _id: qid, _error: "No correct answer specified",
        question_text: qText,
        option_a: opts.A ?? "", option_b: opts.B ?? "", option_c: opts.C ?? "", option_d: opts.D ?? "",
        correct_option: "A", explanation,
      });
      continue;
    }

    questions.push({
      _id: qid,
      question_text: qText,
      option_a: opts.A ?? "", option_b: opts.B ?? "", option_c: opts.C ?? "", option_d: opts.D ?? "",
      correct_option: answer as "A"|"B"|"C"|"D",
      explanation,
    });
  }

  return { questions, errors };
}
