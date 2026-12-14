"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { fetchCards, RequestError } from "@/lib/api";
import { DECKS, dueCards, fresh, isRight, normalise, ROUND_SIZE, type Card, type DeckId, type Direction } from "@/lib/cards";
import { CONJUGATION_CARDS } from "@/lib/conjugation";
import { addCards, gradeCard, loadCards, loadWords, useCards } from "@/lib/storage";
import { Button, ErrorNote, Spinner } from "./ui";

const DIRECTIONS: { id: Direction; label: string }[] = [
  { id: "both", label: "Both ways" },
  { id: "fr-en", label: "French to English" },
  { id: "en-fr", label: "English to French" },
];

const shuffled = <T,>(items: readonly T[]) =>
  items.map((item) => ({ item, key: Math.random() })).sort((a, b) => a.key - b.key).map(({ item }) => item);

/** Adds verbs never seen before to the ones due for review. */
function verbRound(): Card[] {
  const stored = loadCards();
  const due = dueCards(stored, "conjugation").slice(0, ROUND_SIZE);
  const seen = new Set(stored.map((card) => card.id));
  const groups = new Set(due.map((card) => card.group));
  const unseen = shuffled(CONJUGATION_CARDS)
    .filter((card) => !seen.has(card.id) && !groups.has(card.group) && groups.add(card.group))
    .slice(0, ROUND_SIZE - due.length);
  return shuffled([...due, ...unseen.map(fresh)]);
}

/** Cards due now, completed by a set written by Claude when too few are left. */
async function prepareRound(deck: DeckId, direction: Direction, signal: AbortSignal): Promise<Card[]> {
  if (deck === "conjugation") return verbRound();
  const pick = () => shuffled(dueCards(loadCards(), deck, direction).slice(0, ROUND_SIZE));
  const ready = pick();
  if (deck === "mistakes") return ready;

  const cards = loadCards().filter((card) => card.deck === deck);
  const known = new Set(cards.map((card) => card.group));
  const include = deck === "vocabulary" ? loadWords().map((w) => w.term).filter((term) => !known.has(`word:${normalise(term)}`)).slice(0, 10) : [];
  if (ready.length >= ROUND_SIZE && !include.length) return ready;

  try {
    addCards(await fetchCards(
      deck === "vocabulary"
        ? { deck, include, avoid: cards.filter((c) => c.direction === "en-fr").map((c) => c.prompt).slice(-200) }
        : {
            deck,
            mistakes: loadCards().filter((c) => c.deck === "mistakes").slice(-8).map((c) => `${c.prompt} -> ${c.answers[0]}`.slice(0, 300)),
            avoid: cards.slice(-40).map((c) => c.prompt.slice(0, 400)),
          },
      signal,
    ));
  } catch (error) {
    // Reviews still work without Claude.
    if (signal.aborted || !ready.length) throw error;
  }
  return pick();
}

function Question({ card, onDone }: { card: Card; onDone: (right: boolean) => void }) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<boolean | null>(null);
  const next = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (result !== null) next.current?.focus();
  }, [result]);

  const check = (value: string) => {
    setAnswer(value);
    setResult(isRight(card, value));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (answer.trim()) check(answer);
  };

  return (
    <div className="animate-stage">
      <p className="text-sm font-medium text-muted">{card.instruction}</p>
      <p className="mt-2 font-serif text-2xl font-semibold text-balance sm:text-3xl">{card.prompt}</p>
      {card.hint && <p className="mt-2 text-muted">{card.hint}</p>}

      {card.options ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {card.options.map((option) => {
            const state = result === null ? "border-line bg-surface hover:border-accent"
              : option === card.answers[0] ? "border-good bg-good-soft"
              : option === answer ? "border-bad bg-bad-soft" : "border-line bg-surface opacity-60";
            return (
              <button key={option} type="button" disabled={result !== null} onClick={() => check(option)} className={`min-h-12 rounded-xl border px-4 py-3 text-left font-medium transition ${state}`}>
                {option}
              </button>
            );
          })}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 flex flex-wrap gap-3">
          <input
            autoFocus
            aria-label="Your answer"
            lang={card.direction === "en-fr" ? "fr" : "en"}
            value={answer}
            readOnly={result !== null}
            onChange={(event) => setAnswer(event.target.value)}
            autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            className={`min-h-12 min-w-0 flex-1 basis-64 rounded-lg border bg-surface px-4 text-lg ${result === null ? "border-line" : result ? "border-good" : "border-bad"}`}
          />
          {result === null && <Button type="submit" disabled={!answer.trim()}>Check</Button>}
          {result === null && <Button variant="quiet" onClick={() => setResult(false)}>I don&apos;t know</Button>}
        </form>
      )}

      {result !== null && (
        <div role="status" className={`mt-6 rounded-xl p-5 ${result ? "bg-good-soft" : "bg-bad-soft"}`}>
          <p className={`font-semibold ${result ? "text-good" : "text-bad"}`}>{result ? "Right" : "Not quite"}</p>
          <p className="mt-1 text-lg font-semibold">
            {card.deck === "vocabulary" ? card.answers.slice(0, 4).join(", ") : card.options ? card.prompt.replace("___", card.answers[0]) : card.answers[0]}
          </p>
          <p className="mt-2">{card.explanation}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button ref={next} type="button" onClick={() => onDone(result)} className="min-h-11 rounded-lg bg-accent px-5 text-[15px] font-semibold text-on-accent transition hover:opacity-90">
              Next
            </button>
            {!result && !card.options && answer.trim() && <Button variant="quiet" onClick={() => onDone(true)}>My answer was right</Button>}
          </div>
        </div>
      )}
    </div>
  );
}

function Round({ deck, direction, onExit }: { deck: DeckId; direction: Direction; onExit: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [size, setSize] = useState(0);
  const [turn, setTurn] = useState(0);
  const [missed, setMissed] = useState<Card[]>([]);
  const [error, setError] = useState<string | null>(null);
  const label = DECKS.find((d) => d.id === deck)?.label;

  // The zero timeout lets React's development double-mount cancel the first run.
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const cards = await prepareRound(deck, direction, controller.signal);
        if (controller.signal.aborted) return;
        setQueue(cards);
        setSize(cards.length);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof RequestError ? cause.message : "Something went wrong. Please try again.");
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [deck, direction, attempt]);

  const restart = () => {
    setQueue(null);
    setMissed([]);
    setError(null);
    setAttempt((n) => n + 1);
  };

  const done = (right: boolean) => {
    if (!queue) return;
    const [card, ...rest] = queue;
    gradeCard(card, right);
    if (!right && !missed.includes(card)) setMissed([...missed, card]);
    // A missed card comes back at the end of the round until it is right.
    setQueue(right ? rest : [...rest, card]);
    setTurn((n) => n + 1);
  };

  const exit = <Button variant="quiet" onClick={onExit}>All flashcards</Button>;

  return (
    <div className="mx-auto max-w-2xl pt-8">
      <div className="mb-8 flex items-center justify-between gap-4 border-b border-line pb-4 text-sm">
        <h1 className="font-semibold text-accent">{label}</h1>
        {queue && queue.length > 0 && <p className="text-muted tabular-nums">{queue.length} {queue.length === 1 ? "card" : "cards"} left</p>}
      </div>

      {error ? (
        <ErrorNote message={error}><Button onClick={restart}>Try again</Button>{exit}</ErrorNote>
      ) : !queue ? (
        <Spinner label={deck === "gaps" ? "Preparing your cards. New sentences can take up to a minute." : "Preparing your cards"} />
      ) : queue.length ? (
        <>
          <Question key={`${queue[0].id}-${turn}`} card={queue[0]} onDone={done} />
          <div className="mt-10"><Button variant="quiet" onClick={onExit}>Stop here</Button></div>
        </>
      ) : size ? (
        <div className="animate-stage">
          <h2 className="text-3xl font-bold tracking-tight">{size - missed.length} of {size} right first time</h2>
          {missed.length > 0 && (
            <>
              <p className="mt-3 text-muted">These will come back tomorrow:</p>
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {missed.map((card) => (
                  <li key={card.id} className="py-3"><span className="text-muted">{card.prompt}</span><span className="block font-semibold">{card.answers[0]}</span></li>
                ))}
              </ul>
            </>
          )}
          <div className="mt-8 flex flex-wrap gap-3"><Button onClick={restart}>Another round</Button>{exit}</div>
        </div>
      ) : (
        <div className="animate-stage">
          <h2 className="text-2xl font-bold tracking-tight">Nothing to review right now</h2>
          <p className="mt-3 mb-6 text-muted">Your essay mistakes are added here each time an essay is marked, and come back when it is time to review them.</p>
          {exit}
        </div>
      )}
    </div>
  );
}

export function Flashcards() {
  const cards = useCards();
  const [deck, setDeck] = useState<DeckId | null>(null);
  const [direction, setDirection] = useState<Direction>("both");

  if (deck) return <Round deck={deck} direction={direction} onExit={() => setDeck(null)} />;

  return (
    <div className="animate-stage pt-8">
      <h1 className="text-3xl font-bold tracking-tight">Flashcards</h1>
      <p className="mt-2 max-w-xl text-muted">Rounds of {ROUND_SIZE} cards. What you miss comes back sooner, what you know comes back later.</p>

      <fieldset className="mt-8">
        <legend className="mb-3 text-sm font-medium text-muted">Vocabulary direction</legend>
        <div className="flex flex-wrap gap-2">
          {DIRECTIONS.map((option) => (
            <label key={option.id} className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium transition hover:border-accent has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-accent">
              <input type="radio" name="direction" checked={direction === option.id} onChange={() => setDirection(option.id)} className="sr-only" />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {DECKS.map((item) => {
          const due = dueCards(cards, item.id, direction).length;
          return (
            <li key={item.id}>
              <button type="button" onClick={() => setDeck(item.id)} className="flex h-full w-full flex-col items-start rounded-xl border border-line bg-surface p-5 text-left transition hover:border-accent">
                <span className="block text-lg font-semibold">{item.label}</span>
                <span className="mt-1 block text-sm text-muted">{item.blurb}</span>
                <span className={`mt-auto block pt-3 text-sm font-medium ${due ? "text-accent" : "text-muted"}`}>
                  {due ? `${due} to review` : item.id === "mistakes" ? "Nothing to review" : "New cards"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
