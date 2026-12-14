"use client";

import { useSyncExternalStore } from "react";
import { fresh, reschedule, type Card, type NewCard } from "./cards";
import { FORMATS, type ExamFormat, type Mode, type ThemeId } from "./config";
import type { Content, Correction, Exercises, SessionConfig, VocabItem } from "./types";

export interface HistoryEntry {
  id: string;
  date: string;
  theme: ThemeId;
  mode: Mode;
  format: ExamFormat;
  title: string;
  url: string;
  seconds: number;
  quizScore: number;
  quizTotal: number;
  writingScore?: number;
  writingMax?: number;
}

export interface SavedWord extends VocabItem {
  savedAt: string;
  from: string;
}

export type Step = "media" | "quiz" | "writing" | "done";

/** Everything needed to pick an unfinished session up after a reload. */
export interface SessionState {
  id: string;
  config: SessionConfig;
  step: Step;
  seconds: number;
  content: Content;
  exercises?: Exercises;
  answers: (number | null)[];
  submitted: boolean;
  draft: string;
  correction?: Correction;
}

const KEYS = { history: "et.history", words: "et.vocabulary", seen: "et.seen", session: "et.session.v1", cards: "et.cards" } as const;

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: unknown }>();

function read<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return fallback;
  }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  let value = fallback;
  try {
    if (raw) value = JSON.parse(raw) as T;
  } catch {
    // Damaged entry: start again from the default value.
  }
  cache.set(key, { raw, value });
  return value;
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn("Could not save to localStorage:", error);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const NO_HISTORY: HistoryEntry[] = [];
const NO_WORDS: SavedWord[] = [];
const NO_CARDS: Card[] = [];

export const useHistory = () => useSyncExternalStore(subscribe, () => read(KEYS.history, NO_HISTORY), () => NO_HISTORY);
export const useWords = () => useSyncExternalStore(subscribe, () => read(KEYS.words, NO_WORDS), () => NO_WORDS);
export const useCards = () => useSyncExternalStore(subscribe, loadCards, () => NO_CARDS);
export const useSavedSession = () => useSyncExternalStore(subscribe, loadSession, () => null);

export function saveHistory(entry: HistoryEntry) {
  const others = read(KEYS.history, NO_HISTORY).filter((e) => e.id !== entry.id);
  write(KEYS.history, [entry, ...others].slice(0, 200));
}

export function toggleWord(item: VocabItem, from: string) {
  const words = read(KEYS.words, NO_WORDS);
  const same = (w: SavedWord) => w.term.toLowerCase() === item.term.toLowerCase();
  write(KEYS.words, words.some(same) ? words.filter((w) => !same(w)) : [{ ...item, from, savedAt: new Date().toISOString() }, ...words]);
}

export const loadWords = () => read(KEYS.words, NO_WORDS);
export function loadCards() {
  return read(KEYS.cards, NO_CARDS);
}

/** Cards already known keep their schedule. */
export function addCards(cards: NewCard[]) {
  const known = new Set(loadCards().map((card) => card.id));
  const added = cards.filter((card) => !known.has(card.id) && known.add(card.id)).map(fresh);
  if (added.length) write(KEYS.cards, [...loadCards(), ...added]);
}

export function gradeCard(card: Card, right: boolean) {
  // Read again: the card may have been graded a first time in this round.
  const current = loadCards().find((c) => c.id === card.id) ?? card;
  write(KEYS.cards, [...loadCards().filter((c) => c.id !== card.id), reschedule(current, right)]);
}

export const loadSeen = () => read<string[]>(KEYS.seen, []);
export const markSeen = (id: string) => write(KEYS.seen, [id, ...loadSeen().filter((s) => s !== id)].slice(0, 80));

export function loadSession(): SessionState | null {
  const session = read<SessionState | null>(KEYS.session, null);
  // A session in a format that no longer exists cannot be resumed.
  return session && FORMATS.includes(session.config.format) ? session : null;
}
export const saveSession = (session: SessionState | null) => write(KEYS.session, session);

export function clearAll() {
  Object.values(KEYS).forEach((key) => write(key, null));
}
