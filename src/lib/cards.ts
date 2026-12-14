import { splitSentences } from "./text";
import type { Correction } from "./types";

export const DECKS = [
  { id: "mistakes", label: "My mistakes", blurb: "The errors from your essays, to correct yourself" },
  { id: "vocabulary", label: "Vocabulary", blurb: "Type the translation, between French and English" },
  { id: "conjugation", label: "Verbs", blurb: "Type the verb in the right tense" },
  { id: "gaps", label: "Missing word", blurb: "Grammar: choose the word that completes the sentence" },
] as const;

export type DeckId = (typeof DECKS)[number]["id"];
export type Direction = "both" | "fr-en" | "en-fr";

export interface Card {
  id: string;
  deck: DeckId;
  /** Cards of one group give each other's answer away, so a round takes only one. */
  group: string;
  instruction: string;
  prompt: string;
  hint?: string;
  /** The first answer is the one shown. */
  answers: string[];
  /** Present on multiple-choice cards only. */
  options?: string[];
  explanation: string;
  direction?: Exclude<Direction, "both">;
  /** Number of right answers in a row, which sets the delay before the next review. */
  box: number;
  due: string;
}

export type NewCard = Omit<Card, "box" | "due">;

export const ROUND_SIZE = 10;
const DAY = 86_400_000;
const DELAY_DAYS = [0, 1, 3, 7, 16, 35];

export const fresh = (card: NewCard): Card => ({ ...card, box: 0, due: new Date().toISOString() });

export function reschedule(card: Card, right: boolean): Card {
  const box = right ? Math.min(card.box + 1, DELAY_DAYS.length - 1) : 0;
  return { ...card, box, due: new Date(Date.now() + DELAY_DAYS[box] * DAY).toISOString() };
}

const matches = (card: Card, deck: DeckId, direction: Direction) =>
  card.deck === deck && (direction === "both" || !card.direction || card.direction === direction);

export function dueCards(cards: Card[], deck: DeckId, direction: Direction = "both"): Card[] {
  const now = new Date().toISOString();
  const groups = new Set<string>();
  return cards
    .filter((card) => matches(card, deck, direction) && card.due <= now)
    .sort((a, b) => a.due.localeCompare(b.due))
    .filter((card) => !groups.has(card.group) && groups.add(card.group));
}

/** Ignores case, accents, punctuation and spacing. */
export const normalise = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[’‘`]/g, "'").replace(/œ/g, "oe").replace(/[^\p{L}\p{N}' ]/gu, " ").replace(/\s+/g, " ").trim();

const withoutArticle = (text: string) => normalise(text).replace(/^(?:(?:to|the|an?|le|la|les|un|une|des|du|se) |(?:l|d|s)'\s*)/, "");

export function isRight(card: Card, answer: string) {
  if (card.options) return card.answers[0] === answer;
  // Articles are part of the point when correcting a mistake, not when translating a word.
  const clean = card.deck === "vocabulary" ? withoutArticle : normalise;
  const given = clean(answer);
  return given !== "" && card.answers.some((expected) => clean(expected) === given);
}

export function mistakeCards(errors: Correction["errors"], essay: string): NewCard[] {
  const sentences = splitSentences(essay);
  // Capitals and punctuation are ignored when an answer is checked, so they make no useful card.
  return errors.filter((e) => normalise(e.original) !== normalise(e.correction)).map(({ original, correction, explanation }) => {
    const wrong = original.trim();
    const sentence = sentences.find((s) => s.includes(wrong));
    const id = `mistake:${normalise(wrong)}>${normalise(correction)}`;
    return {
      id, deck: "mistakes", group: id, instruction: "Correct this", prompt: wrong,
      hint: sentence && sentence !== wrong ? sentence : undefined, answers: [correction.trim()], explanation,
    };
  });
}

export interface VocabularyEntry { english: string; englishAlternatives: string[]; french: string[]; partOfSpeech: string; example: string }

export function vocabularyCards(entry: VocabularyEntry): NewCard[] {
  const group = `word:${normalise(entry.english)}`;
  const shared = { deck: "vocabulary" as const, group, hint: entry.partOfSpeech, explanation: entry.example };
  return [
    { ...shared, id: `${group}:fr-en`, direction: "fr-en", instruction: "Translate into English", prompt: entry.french.slice(0, 2).join(", "), answers: [entry.english, ...entry.englishAlternatives] },
    { ...shared, id: `${group}:en-fr`, direction: "en-fr", instruction: "Translate into French", prompt: entry.english, answers: entry.french },
  ];
}
