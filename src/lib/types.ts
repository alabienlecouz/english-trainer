import type { ExamFormat, Mode, ThemeId } from "./config";

export interface SessionConfig {
  theme: ThemeId;
  mode: Mode;
  format: ExamFormat;
}

interface BaseContent {
  /** Stable id, sent back as `exclude` so the same item is not served twice. */
  id: string;
  title: string;
  source: string;
  url: string;
  /** Article paragraphs, or the transcript. Blocks starting with "## " are headings. */
  text: string;
  wordCount: number;
}

export interface Article extends BaseContent {
  kind: "reading";
  /** ISO date, known for news stories only. */
  published?: string;
}

export interface Video extends BaseContent {
  kind: "listening";
  videoId: string;
  durationSeconds: number;
  /** Videos passed over before this one (no captions, not embeddable...). */
  skipped: number;
}

export type Content = Article | Video;

export type QuestionType = "main_idea" | "detail" | "vocabulary" | "inference";

export interface Option {
  text: string;
  explanation: string;
}

export interface Question {
  type: QuestionType;
  question: string;
  options: Option[];
  correctIndex: number;
  evidence: string;
}

export interface VocabItem {
  term: string;
  partOfSpeech: string;
  definition: string;
  example: string;
}

export interface WritingTask {
  prompt: string;
  points: string[];
}

export interface Exercises {
  questions: Question[];
  writing: WritingTask;
  vocabulary: VocabItem[];
}

export interface Criterion {
  key: "task" | "coherence" | "lexical" | "grammar";
  label: string;
  score: number;
  comment: string;
}

export interface Correction {
  /** IELTS band (0-9) or TOEFL section score (1-6). */
  overall: number;
  overallMax: number;
  criterionMax: number;
  criteria: Criterion[];
  summary: string;
  errors: { original: string; correction: string; explanation: string }[];
  improvedVersion: string;
}

export interface ApiError {
  code: string;
  message: string;
}
