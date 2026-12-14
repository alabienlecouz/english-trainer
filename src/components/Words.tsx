"use client";

import { toggleWord, useWords } from "@/lib/storage";
import type { VocabItem } from "@/lib/types";

export function WordList({ items, from }: { items: VocabItem[]; from: (item: VocabItem) => string }) {
  const words = useWords();
  const saved = new Set(words.map((w) => w.term.toLowerCase()));

  return (
    <ul className="mt-4 divide-y divide-line border-y border-line">
      {items.map((item) => {
        const isSaved = saved.has(item.term.toLowerCase());
        return (
          <li key={item.term} className="flex items-start justify-between gap-4 py-4">
            <div>
              <p><strong className="font-serif text-lg">{item.term}</strong> <span className="text-sm text-muted">{item.partOfSpeech}</span></p>
              <p className="mt-1">{item.definition}</p>
              <p className="mt-1 font-serif text-muted italic">{item.example}</p>
            </div>
            <button
              type="button"
              aria-pressed={isSaved}
              aria-label={isSaved ? `Remove ${item.term} from my words` : `Save ${item.term}`}
              onClick={() => toggleWord(item, from(item))}
              className={`min-h-10 shrink-0 rounded-lg border px-4 text-sm font-semibold transition ${isSaved ? "border-transparent bg-accent-soft text-accent" : "border-line hover:bg-sunken"}`}
            >
              {isSaved ? "Saved" : "Save"}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
