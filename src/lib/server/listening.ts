import "server-only";
import { fetchTranscript, YoutubeTranscriptNotAvailableLanguageError, YoutubeTranscriptTooManyRequestError } from "youtube-transcript";
import { Innertube, Parser, YTNodes } from "youtubei.js";
import type { ExamFormat, ThemeId } from "../config";
import { countWords, decodeEntities } from "../text";
import type { Video } from "../types";
import { AppError, fetchJson, fetchText, shuffle, TOPICS, type Topic } from "./http";

const MIN_SECONDS = 4 * 60;
const MAX_SECONDS = 10 * 60;
const MIN_WORDS = 300;
const MAX_ATTEMPTS = 10;

/** Queries name established educational channels: clear speech and reliable captions. */
const QUERIES: Record<Topic, Record<ExamFormat, string[]>> = {
  tech: {
    toefl: ["CNBC explains technology company", "Wall Street Journal tech explained", "BBC News technology explained"],
    ielts: ["TED-Ed artificial intelligence", "TED-Ed technology", "BBC Ideas technology future"],
  },
  business: {
    toefl: ["CNBC explains economy", "Wall Street Journal business model explained", "Vox business explained"],
    ielts: ["TED-Ed economics", "The Economist explained economy", "BBC Ideas work money"],
  },
  science: {
    toefl: ["CNBC explains energy climate", "Vox climate explained", "National Geographic 101"],
    ielts: ["TED-Ed environment", "SciShow climate", "TED-Ed space science"],
  },
  history: {
    toefl: ["Vox history explained", "Great Big Story culture", "BBC Ideas culture"],
    ielts: ["TED-Ed history", "TED-Ed art culture", "BBC Ideas history"],
  },
  health: {
    toefl: ["CNBC health industry explained", "Vox health explained", "BBC Ideas wellbeing work"],
    ielts: ["TED-Ed psychology", "TED-Ed health brain", "BBC Ideas psychology"],
  },
  news: {
    toefl: ["CNBC International explains", "Wall Street Journal world explained", "Vox world news explained"],
    ielts: ["The Economist geopolitics explained", "DW News analysis world", "Vox Atlas borders explained"],
  },
};

/** Searched among the videos of the last month only. */
const FINANCE_QUERIES: Record<ExamFormat, string[]> = {
  toefl: ["CNBC Federal Reserve interest rates", "Bloomberg economy inflation", "Yahoo Finance Fed economy", "Wall Street Journal economy explained", "CNBC International trade tariffs"],
  ielts: ["The Economist economy geopolitics", "DW Business central bank economy", "Bloomberg geopolitics explained", "Financial Times economy explained", "Al Jazeera global economy explained"],
};

/** Recent finance searches also return unknown channels with sensational or automated videos: only these are kept. */
const NEWSROOMS = /^(CNBC|Bloomberg|Yahoo Finance|The Wall Street Journal|WSJ|The Economist|DW|Financial Times|FT|Al Jazeera|BBC|Reuters|Sky News|PBS|CBS|NBC|ABC News|CNN|Channel 4|France 24|FRANCE 24|Vox|Times Radio|TLDR News|Council on Foreign Relations|Chatham House|World Economic Forum|European Central Bank|Federal Reserve|IMF)/;

interface Candidate { id: string; title: string; channel: string; seconds: number }

// Unknown page elements are expected and would fill the console.
Parser.setParserErrorHandler(() => {});

let innertube: Promise<Innertube> | undefined;

async function searchInnertube(query: string, recent: boolean): Promise<Candidate[]> {
  innertube ??= Innertube.create({ lang: "en", location: "US", retrieve_player: false });
  try {
    const results = await (await innertube).search(query, { type: "video", ...(recent && { upload_date: "month" as const }) });
    const videos = results.videos.filterType(YTNodes.Video);
    // YouTube gives some sessions a layout the library cannot read, and every
    // video is then dropped. Such a session never recovers, so it is not reused.
    if (!videos.length) innertube = undefined;
    return videos.map((video) => ({
      id: video.video_id, title: video.title.toString(), channel: video.author.name, seconds: video.duration.seconds ?? 0,
    }));
  } catch (error) {
    innertube = undefined;
    throw error;
  }
}

interface VideoRenderer {
  videoId?: string;
  title?: { runs?: { text: string }[] };
  ownerText?: { runs?: { text: string }[] };
  lengthText?: { simpleText?: string };
}

function collectRenderers(node: unknown, found: VideoRenderer[] = []): VideoRenderer[] {
  if (Array.isArray(node)) node.forEach((child) => collectRenderers(child, found));
  else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (key === "videoRenderer") found.push(value as VideoRenderer);
      else collectRenderers(value, found);
    }
  }
  return found;
}

/** YouTube's own code for the filters "this month" and "video". */
const RECENT_VIDEOS = "EgQIBBAB";

/** Second keyless route: the data embedded in the public results page. */
async function searchResultsPage(query: string, recent: boolean): Promise<Candidate[]> {
  const html = await fetchText(`https://www.youtube.com/results?${new URLSearchParams({ search_query: query, hl: "en", gl: "US", ...(recent && { sp: RECENT_VIDEOS }) })}`);
  const json = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/)?.[1];
  if (!json) return [];
  return collectRenderers(JSON.parse(json)).flatMap((v) => {
    const length = v.lengthText?.simpleText;
    if (!v.videoId || !length) return [];
    return [{
      id: v.videoId,
      title: v.title?.runs?.map((r) => r.text).join("") ?? "YouTube video",
      channel: v.ownerText?.runs?.[0]?.text ?? "YouTube",
      seconds: length.split(":").reduce((total, part) => total * 60 + Number(part), 0),
    }];
  });
}

async function searchKeyless(query: string, recent: boolean): Promise<Candidate[]> {
  for (const route of [searchInnertube, searchResultsPage]) {
    try {
      const videos = await route(query, recent);
      if (videos.length) return videos;
      console.warn(`[listening] ${route.name} returned nothing for "${query}"`);
    } catch (error) {
      console.warn(`[listening] ${route.name} failed:`, error instanceof Error ? error.message : error);
    }
  }
  throw new Error("No search route returned any video");
}

const isoSeconds = (iso: string) => {
  const [, h, m, s] = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/) ?? [];
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
};

async function searchOfficial(query: string, recent: boolean, key: string): Promise<Candidate[]> {
  const base = "https://www.googleapis.com/youtube/v3";
  const search = await fetchJson<{ items: { id: { videoId: string } }[] }>(
    `${base}/search?${new URLSearchParams({
      key, q: query, part: "id", type: "video", maxResults: "25", videoDuration: "medium",
      videoCaption: "closedCaption", videoEmbeddable: "true", relevanceLanguage: "en", safeSearch: "strict",
      ...(recent && { publishedAfter: new Date(Date.now() - 30 * 86_400_000).toISOString() }),
    })}`,
  );
  const ids = search.items.map((item) => item.id.videoId).join(",");
  if (!ids) return [];
  const details = await fetchJson<{
    items: { id: string; snippet: { title: string; channelTitle: string }; contentDetails: { duration: string } }[];
  }>(`${base}/videos?${new URLSearchParams({ key, id: ids, part: "snippet,contentDetails" })}`);
  return details.items.map((item) => ({
    id: item.id, title: decodeEntities(item.snippet.title), channel: item.snippet.channelTitle, seconds: isoSeconds(item.contentDetails.duration),
  }));
}

async function search(query: string, recent: boolean): Promise<Candidate[]> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (key) {
    try {
      return await searchOfficial(query, recent, key);
    } catch (error) {
      console.warn("[listening] YouTube Data API failed, using keyless search:", error instanceof Error ? error.message : "unknown error");
    }
  }
  return searchKeyless(query, recent);
}

/** oEmbed answers with an error when the owner forbids embedding or the video is gone. */
async function isEmbeddable(id: string) {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
  const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`, { signal: AbortSignal.timeout(8_000), cache: "no-store" });
  return response.ok;
}

/** The library matches language codes exactly, so regional tracks (en-GB...) need a second call. */
async function fetchEnglish(id: string) {
  try {
    return await fetchTranscript(id, { lang: "en" });
  } catch (error) {
    const regional = error instanceof YoutubeTranscriptNotAvailableLanguageError && error.message.match(/\ben-[\w-]+/)?.[0];
    if (!regional) throw error;
    return fetchTranscript(id, { lang: regional });
  }
}

async function loadTranscript(id: string): Promise<string | null> {
  const lines = await fetchEnglish(id);
  const text = decodeEntities(lines.map((line) => line.text).join(" "))
    .replace(/\[[^\]]{1,40}\]/g, " ") // [Music], [Applause]
    .replace(/>>+|♪/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return countWords(text) >= MIN_WORDS ? text : null;
}

export async function findVideo(theme: ThemeId, format: ExamFormat, exclude: Set<string>): Promise<Video> {
  let skipped = 0;
  let searchesFailed = 0;
  const tried = new Set(exclude);
  const recent = theme === "finance";
  const queries = shuffle(recent ? FINANCE_QUERIES[format] : QUERIES[shuffle(TOPICS)[0]][format]);

  for (const query of queries) {
    if (skipped >= MAX_ATTEMPTS) break;
    let candidates: Candidate[];
    try {
      candidates = await search(query, recent);
    } catch (error) {
      searchesFailed++;
      console.warn(`[listening] search "${query}" failed:`, error);
      continue;
    }
    const usable = candidates.filter(
      (v) => v.seconds >= MIN_SECONDS && v.seconds <= MAX_SECONDS && !tried.has(v.id) && (!recent || NEWSROOMS.test(v.channel)),
    );

    for (const video of shuffle(usable)) {
      if (skipped >= MAX_ATTEMPTS) break;
      tried.add(video.id);
      try {
        const [embeddable, text] = await Promise.all([isEmbeddable(video.id), loadTranscript(video.id)]);
        if (embeddable && text) {
          return {
            kind: "listening", id: video.id, videoId: video.id, title: video.title, source: video.channel,
            url: `https://www.youtube.com/watch?v=${video.id}`, text, wordCount: countWords(text), durationSeconds: video.seconds, skipped,
          };
        }
      } catch (error) {
        // Every other video would be refused as well, so stop here.
        if (error instanceof YoutubeTranscriptTooManyRequestError) {
          throw new AppError("youtube_limited", "YouTube is limiting requests from your connection. Wait a few minutes, or switch to Reading.", 503);
        }
        console.warn(`[listening] skipped ${video.id}:`, error instanceof Error ? error.message : error);
      }
      skipped++;
    }
  }

  throw searchesFailed === queries.length
    ? new AppError("youtube_unreachable", "YouTube search is not responding. Try again, or switch to Reading.")
    : new AppError("no_video", "No video with English captions was found for this topic. Try again or pick another topic.", 404);
}
