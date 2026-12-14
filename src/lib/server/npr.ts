import "server-only";
import { ARTICLE_MAX_WORDS, ARTICLE_MIN_WORDS, countWords, fitToLength, stripTags } from "../text";
import type { Article } from "../types";
import { fetchText, shuffle } from "./http";

function nprBlocks(html: string): string[] {
  const start = html.indexOf('class="paragraphs-container"');
  const end = html.indexOf("</article>", start);
  const body = start < 0 || end < 0 ? "" : html.slice(start, end);
  return [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)]
    .map((match) => stripTags(match[1]))
    .filter((p) => countWords(p) >= 4 && !/^(copyright|related stor|editor's note)/i.test(p));
}

/** Reads an NPR topic feed. The matching text.npr.org pages are free and carry the full story. */
export async function fromNprFeed(feed: number, exclude: Set<string>): Promise<Article | null> {
  const rss = await fetchText(`https://feeds.npr.org/${feed}/rss.xml`);
  const stories = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const url = item.match(/<link>(https:\/\/www\.npr\.org\/[^<]+)<\/link>/)?.[1];
    const id = url?.match(/\/((?:nx-s1|g-s1)-[\d-]+|\d{6,})(?:\/|$)/)?.[1];
    const date = new Date(item.match(/<pubDate>([^<]+)/)?.[1] ?? "");
    if (!url || !id || exclude.has(`npr-${id}`)) return [];
    return [{ url, id, published: Number.isNaN(date.getTime()) ? undefined : date.toISOString() }];
  });

  for (const story of shuffle(stories).slice(0, 8)) {
    try {
      const html = await fetchText(`https://text.npr.org/${story.id}`);
      const text = fitToLength(nprBlocks(html), ARTICLE_MIN_WORDS, ARTICLE_MAX_WORDS);
      const title = html.match(/class="story-title"[^>]*>([\s\S]*?)<\/h1>/)?.[1];
      if (text && title) {
        return {
          kind: "reading", id: `npr-${story.id}`, title: stripTags(title), source: "NPR",
          url: story.url, published: story.published, text, wordCount: countWords(text),
        };
      }
    } catch (error) {
      console.warn(`[reading] skipped NPR story ${story.id}:`, error);
    }
  }
  return null;
}
