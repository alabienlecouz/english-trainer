import "server-only";
import type { ExamFormat, ThemeId } from "../config";
import { ARTICLE_MAX_WORDS, ARTICLE_MIN_WORDS, countWords, fitToLength } from "../text";
import type { Article } from "../types";
import { findFinanceArticle } from "./finance";
import { AppError, fetchJson, shuffle, TOPICS, type Topic } from "./http";
import { fromNprFeed } from "./npr";

const WIKI_CATEGORIES: Record<Topic, string[]> = {
  tech: ["Artificial intelligence", "Emerging technologies", "Computer security", "Machine learning", "Robotics", "Internet culture", "History of computing"],
  business: ["Macroeconomics", "Marketing", "International trade", "Business models", "Behavioral economics", "Economic bubbles", "Human resource management"],
  science: ["Climate change", "Ecology", "Renewable energy", "Conservation biology", "Oceanography", "Planetary science", "Environmental issues"],
  history: ["Cultural history", "Ancient inventions", "Renaissance", "Industrial Revolution", "Art movements", "Age of Enlightenment", "Social history"],
  health: ["Cognitive biases", "Sleep", "Nutrition", "Public health", "Positive psychology", "Memory", "Motivation"],
  news: ["International relations", "Globalization", "Human migration", "World government", "Sustainable development", "Geopolitics"],
};

const NPR_FEEDS: Partial<Record<Topic, number>> = { tech: 1019, business: 1006, science: 1007, health: 1128, news: 1004 };

interface WikiSearch { query?: { search: { title: string; pageid: number; wordcount: number }[] } }
interface WikiPage { pageid: number; title: string; extract?: string; fullurl?: string; pageviews?: Record<string, number | null> }
interface WikiPages { query?: { pages: WikiPage[] } }

const wikiUrl = (params: Record<string, string>) =>
  `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...params })}`;

const END_SECTIONS = /^(see also|references|notes|footnotes|citations|sources|further reading|external links|bibliography|gallery|works cited)$/i;

export function wikiBlocks(extract: string): string[] {
  const blocks: string[] = [];
  for (const raw of extract.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const heading = line.match(/^=+\s*(.+?)\s*=+$/);
    if (heading) {
      if (END_SECTIONS.test(heading[1])) break;
      // A heading straight after another means the first section had no prose.
      if (blocks.at(-1)?.startsWith("## ")) blocks.pop();
      blocks.push(`## ${heading[1]}`);
      continue;
    }
    // Formula residue and list fragments make poor reading material.
    // A line ending in a colon introduced a list or formula that is no longer there.
    if (line.includes("\\displaystyle") || line.endsWith(":") || countWords(line) < 12) continue;
    blocks.push(line.replace(/\s+([,.;:])/g, "$1").replace(/\(\s*[;,]?\s*\)/g, "").replace(/\s{2,}/g, " "));
  }
  return blocks;
}

async function fromWikipedia(topic: Topic, exclude: Set<string>): Promise<Article | null> {
  const found = await fetchJson<WikiSearch>(
    wikiUrl({
      list: "search", srlimit: "50", srsort: "random", srprop: "wordcount",
      srsearch: `incategory:"${WIKI_CATEGORIES[topic].join("|")}"`,
    }),
  );
  const candidates = (found.query?.search ?? [])
    .filter((p) => p.wordcount >= 900 && !exclude.has(`wiki-${p.pageid}`) && !/^((list|outline|glossary|index|bibliography|timeline) of|\d{4}s? in) /i.test(p.title))
    .slice(0, 40);
  if (!candidates.length) return null;

  // Rank by readership: random category members are often obscure stubs.
  const viewed = await fetchJson<WikiPages>(
    wikiUrl({ prop: "pageviews", pvipdays: "7", pageids: candidates.map((c) => c.pageid).join("|") }),
  );
  const views = (page: WikiPage) => Object.values(page.pageviews ?? {}).reduce<number>((sum, v) => sum + (v ?? 0), 0);
  const popular = (viewed.query?.pages ?? []).sort((a, b) => views(b) - views(a)).slice(0, 8);

  for (const { pageid } of shuffle(popular)) {
    const data = await fetchJson<WikiPages>(
      wikiUrl({ prop: "extracts|info", inprop: "url", explaintext: "1", exsectionformat: "wiki", pageids: String(pageid) }),
    );
    const page = data.query?.pages[0];
    const text = page?.extract ? fitToLength(wikiBlocks(page.extract), ARTICLE_MIN_WORDS, ARTICLE_MAX_WORDS) : null;
    if (page && text) {
      return {
        kind: "reading", id: `wiki-${pageid}`, title: page.title, source: "Wikipedia",
        url: page.fullurl ?? `https://en.wikipedia.org/?curid=${pageid}`, text, wordCount: countWords(text),
      };
    }
  }
  return null;
}

async function fromNpr(topic: Topic, exclude: Set<string>): Promise<Article | null> {
  const feed = NPR_FEEDS[topic];
  return feed ? fromNprFeed(feed, exclude) : null;
}

async function findTopicArticle(topic: Topic, format: ExamFormat, exclude: Set<string>): Promise<Article | null> {
  // TOEFL passages read like an introductory textbook, so it leans more on Wikipedia.
  const newsFirst = topic === "news" || Math.random() < (format === "toefl" ? 0.3 : 0.4);
  const sources = newsFirst ? [fromNpr, fromWikipedia] : [fromWikipedia, fromNpr];

  for (const source of sources) {
    try {
      const article = await source(topic, exclude);
      if (article) return article;
    } catch (error) {
      console.warn(`[reading] ${source.name} failed:`, error);
    }
  }
  return null;
}

export async function findArticle(theme: ThemeId, format: ExamFormat, exclude: Set<string>): Promise<Article> {
  const article = theme === "finance"
    ? await findFinanceArticle(exclude)
    : await findTopicArticle(shuffle(TOPICS)[0], format, exclude);
  if (!article) throw new AppError("no_article", "No suitable article could be loaded. Check your connection, then try again.");
  return article;
}
