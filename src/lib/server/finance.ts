import "server-only";
import { ARTICLE_MAX_WORDS, ARTICLE_MIN_WORDS, countWords, decodeEntities, fitToLength, stripTags } from "../text";
import type { Article } from "../types";
import { fetchText, shuffle } from "./http";
import { fromNprFeed } from "./npr";

/** Older stories are no longer current affairs. */
const MAX_AGE_DAYS = 60;
/** The pick is made among the most recent stories the learner has not read. */
const POOL = 12;

/** The Conversation topic feeds: free, full text, written by academics. */
const CONVERSATION_TOPICS = {
  centralBanks: ["us-federal-reserve-256", "european-central-bank-ecb-128260", "monetary-policy-255", "interest-rates-1102", "bank-of-england-3332"],
  macro: ["inflation-645", "economy-254", "tariffs-14777"],
  geopolitics: ["geopolitics-4230", "tariffs-14777"],
};

/** Topic tags are loose: a football story can be tagged "geopolitics". */
const RELEVANT = /\b(econom\w*|inflation|rates?|central bank\w*|fed|federal reserve|ecb|rba|bank of england|monetary|fiscal|budget|debt|deficit|bonds?|currenc\w*|dollar|euro|yuan|gdp|growth|recession|tariffs?|trade|exports?|imports?|sanctions?|markets?|invest\w*|oil|gas|energy|supply|geopolitic\w*|war|military|nato|g20|g7|brics|opec|summit|treaty|diplom\w*|alliance|china|russia|iran|ukraine|taiwan|european union|eu)\b/i;
const OFF_TOPIC = /\b(football|soccer|cricket|rugby|boxing|gaming|esports|olympic\w*|film|movie|novel|recipes?)\b/i;

/** The site has many stories on Australian domestic policy, which would crowd out the rest. */
const isAustralian = (html: string) => (html.match(/\b(RBA|Australia\w*|Chalmers|Canberra|Grattan)\b/g)?.length ?? 0) >= 3;

const isRecent = (date: string) => Date.now() - Date.parse(date) < MAX_AGE_DAYS * 86_400_000;

/** Paragraphs and headings of an article body, without captions and fine print. */
function htmlBlocks(html: string): string[] {
  const body = html
    .replace(/<figure[\s\S]*?<\/figure>/g, "")
    .replace(/<sup>[\s\S]*?<\/sup>/g, "")
    .replace(/<p class="(?:fine-print|ecb-)[^>]*>[\s\S]*?<\/p>/g, "");
  return [...body.matchAll(/<(p|h2|h3)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g)].flatMap(([, tag, inner]) => {
    const text = stripTags(inner);
    if (tag !== "p") return text ? [`## ${text}`] : [];
    return countWords(text) >= 4 && !/^(read more|this article|sign up|editor)/i.test(text) ? [text] : [];
  });
}

function toArticle(fields: Pick<Article, "id" | "title" | "source" | "url" | "published">, html: string): Article | null {
  const text = fitToLength(htmlBlocks(html), ARTICLE_MIN_WORDS, ARTICLE_MAX_WORDS);
  return text ? { kind: "reading", ...fields, text, wordCount: countWords(text) } : null;
}

async function fromConversation(topics: string[], exclude: Set<string>): Promise<Article | null> {
  const feeds = await Promise.allSettled(topics.map((topic) => fetchText(`https://theconversation.com/topics/${topic}/articles.atom`)));
  const stories = new Map<string, { title: string; url: string; published: string; author: string; html: string }>();

  for (const feed of feeds) {
    if (feed.status === "rejected") {
      console.warn("[finance] The Conversation feed failed:", feed.reason);
      continue;
    }
    for (const [, entry] of feed.value.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
      const tag = (name: string) => entry.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))?.[1] ?? "";
      const id = `tc-${tag("id").match(/(\d+)$/)?.[1]}`;
      const url = entry.match(/<link rel="alternate"[^>]*href="(https:\/\/theconversation\.com\/[^"]+)"/)?.[1];
      const title = stripTags(tag("title"));
      const about = `${title} ${stripTags(tag("summary"))}`;
      const published = tag("published");
      if (!url || exclude.has(id) || !isRecent(published) || !RELEVANT.test(about) || OFF_TOPIC.test(about)) continue;
      const html = decodeEntities(tag("content"));
      if (!isAustralian(html)) stories.set(id, { title, url, published, author: stripTags(tag("name")).split(",")[0], html });
    }
  }

  const recent = [...stories].sort(([, a], [, b]) => b.published.localeCompare(a.published)).slice(0, POOL);
  for (const [id, { author, html, ...story }] of shuffle(recent)) {
    const article = toArticle({ id, ...story, source: author ? `${author}, The Conversation` : "The Conversation" }, html);
    if (article) return article;
  }
  return null;
}

async function fromEcbBlog(exclude: Set<string>): Promise<Article | null> {
  const rss = await fetchText("https://www.ecb.europa.eu/rss/blog.html");
  const posts = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].flatMap(([, item]) => {
    const url = item.match(/<link>(https:\/\/www\.ecb\.europa\.eu\/[^<]+)<\/link>/)?.[1]?.replace(".eu//", ".eu/");
    const id = url?.match(/(ecb\.blog[\w~]+)/)?.[1];
    const date = new Date(item.match(/<pubDate>([^<]+)/)?.[1] ?? "");
    const title = stripTags(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
    if (!url || !id || !title || Number.isNaN(date.getTime()) || exclude.has(id) || !isRecent(date.toISOString())) return [];
    return [{ id, url, title, published: date.toISOString(), source: "The ECB Blog" }];
  });

  for (const post of shuffle(posts).slice(0, 4)) {
    const html = await fetchText(post.url);
    const article = toArticle(post, html.match(/<main[\s\S]*?<\/main>/)?.[0].split('class="related-topics"')[0] ?? "");
    if (article) return article;
  }
  return null;
}

/** Current stories on the economy, central banks and geopolitics. */
export async function findFinanceArticle(exclude: Set<string>): Promise<Article | null> {
  const { centralBanks, macro, geopolitics } = CONVERSATION_TOPICS;
  // One subject is drawn first so that each gets its share, whatever its volume of stories.
  const sources = shuffle([
    { name: "central banks", load: () => fromConversation(centralBanks, exclude) },
    { name: "economy", load: () => fromConversation(macro, exclude) },
    { name: "geopolitics", load: () => fromConversation(geopolitics, exclude) },
    { name: "NPR economy", load: () => fromNprFeed(1017, exclude) },
    { name: "ECB blog", load: () => fromEcbBlog(exclude) },
  ]);
  for (const { name, load } of sources) {
    try {
      const article = await load();
      if (article) return article;
    } catch (error) {
      console.warn(`[finance] ${name} failed:`, error);
    }
  }
  return null;
}
