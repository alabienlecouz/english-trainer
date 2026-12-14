export const THEMES = [
  { id: "random", label: "Random", blurb: "Technology, science, history, health, business or world news" },
  { id: "finance", label: "Finance", blurb: "Current stories on the economy, central banks and geopolitics" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export type Mode = "reading" | "listening";
export type ExamFormat = "toefl" | "ielts";

export const THEME_IDS = THEMES.map((t) => t.id) as [ThemeId, ...ThemeId[]];
export const MODES = ["reading", "listening"] as const satisfies readonly Mode[];
export const FORMATS = ["toefl", "ielts"] as const satisfies readonly ExamFormat[];

export const FORMAT_LABEL: Record<ExamFormat, string> = { toefl: "TOEFL", ielts: "IELTS" };
/** Sessions saved before TOEFL replaced TOEIC still carry the old name. */
export const formatLabel = (id: string) => FORMAT_LABEL[id as ExamFormat] ?? id.toUpperCase();
export const themeLabel = (id: ThemeId) => THEMES.find((t) => t.id === id)?.label ?? id;

export const ESSAY_MIN = 120;
export const ESSAY_MAX = 180;
/** Below this there is not enough text to mark. */
export const ESSAY_FLOOR = 30;
export const ESSAY_CHAR_LIMIT = 6000;
