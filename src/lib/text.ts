export const ARTICLE_MIN_WORDS = 600;
export const ARTICLE_MAX_WORDS = 800;

export const countWords = (text: string) => text.trim().match(/\S+/g)?.length ?? 0;

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  mdash: "—", ndash: "–", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”",
};

function decodeOnce(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED[entity.toLowerCase()] ?? match;
  });
}

/** Captions are often escaped twice (`&amp;#39;`), hence the second pass. */
export const decodeEntities = (text: string) => decodeOnce(decodeOnce(text));

export const stripTags = (html: string) =>
  decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/ ([,.;:!?)”])/g, "$1").trim();

/** Sentence ends, ignoring initials ("U.S.", "J. Smith") and common titles. */
const SENTENCE_BREAK = /(?<=[.!?]["”’)]*)(?<!\b(?:[A-Z]|Mr|Mrs|Ms|Dr|St|Prof|Inc|vs|etc|No)\.)\s+(?=["“‘(]?[A-Z0-9])/;

export const splitSentences = (text: string) => text.split(/\n+/).flatMap((line) => line.split(SENTENCE_BREAK)).filter(Boolean);

/**
 * Keeps whole paragraphs until `min` words are reached, cutting the last one at a
 * sentence end so that the result never exceeds `max`. Returns null if too short.
 */
export function fitToLength(blocks: string[], min: number, max: number): string | null {
  const kept: string[] = [];
  let total = 0;

  for (const block of blocks) {
    if (total >= min) break;
    if (block.startsWith("## ")) {
      kept.push(block);
      continue;
    }
    const size = countWords(block);
    if (total + size <= max) {
      kept.push(block);
      total += size;
      continue;
    }
    const partial: string[] = [];
    for (const sentence of block.split(SENTENCE_BREAK)) {
      const next = countWords(sentence);
      if (total + next > max || total >= min) break;
      partial.push(sentence);
      total += next;
    }
    if (partial.length) kept.push(partial.join(" "));
    break;
  }

  while (kept.at(-1)?.startsWith("## ")) kept.pop();
  return total >= min ? kept.join("\n\n") : null;
}

export const formatClock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
