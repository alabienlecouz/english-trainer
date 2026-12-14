import "server-only";
import { z } from "zod";
import type { ApiError } from "../types";

/** An error whose message is safe and useful to show to the learner. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 502,
  ) {
    super(message);
  }
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * The API spends the owner's Claude credit and has no accounts, so it only answers
 * this app's own pages, on this computer. Without these checks, any website open in
 * the browser could call it. To host the app, add real authentication first.
 */
function assertLocal(request: Request) {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const allowed =
    LOCAL_HOSTS.has(host.replace(/:\d+$/, "")) && // refuses DNS rebinding and public hosting
    (!origin || origin === `http://${host}`) &&
    (!site || site === "same-origin" || site === "none") &&
    (request.method === "GET" || request.headers.get("content-type")?.split(";")[0].trim() === "application/json");
  if (!allowed) throw new AppError("forbidden", "This app only answers requests from its own pages on this computer.", 403);
}

export async function handle(request: Request, run: () => Promise<unknown>): Promise<Response> {
  try {
    assertLocal(request);
    return Response.json(await run());
  } catch (error) {
    if (error instanceof AppError) {
      return Response.json({ error: { code: error.code, message: error.message } satisfies ApiError }, { status: error.status });
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return Response.json({ error: { code: "bad_request", message: "The request was not valid." } satisfies ApiError }, { status: 400 });
    }
    console.error(error);
    return Response.json(
      { error: { code: "unexpected", message: "Something went wrong on the server. Please try again." } satisfies ApiError },
      { status: 500 },
    );
  }
}

const USER_AGENT = "english-trainer/0.1 (local learning app)";

export async function fetchText(url: string, retries = 2): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (response.status === 429 && retries > 0) {
    const wait = Math.min(Number(response.headers.get("retry-after")) || 2, 5);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    return fetchText(url, retries - 1);
  }
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).host}`);
  return response.text();
}

export const fetchJson = async <T>(url: string): Promise<T> => JSON.parse(await fetchText(url)) as T;

/** Subjects the "random" theme draws from. Server only: the learner does not choose them. */
export const TOPICS = ["tech", "business", "science", "history", "health", "news"] as const;
export type Topic = (typeof TOPICS)[number];

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Reads `exclude=a,b,c`: ids of items the learner has already seen. */
export const readExclude = (params: URLSearchParams) =>
  new Set((params.get("exclude") ?? "").split(",").filter(Boolean).slice(0, 100));
