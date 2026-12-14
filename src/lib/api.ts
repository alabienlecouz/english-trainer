import type { NewCard } from "./cards";
import { loadSeen } from "./storage";
import type { ApiError, Content, Correction, Exercises, SessionConfig, WritingTask } from "./types";

export class RequestError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new RequestError("offline", "The local server is not responding. Check that it is still running.");
  }
  const body = (await response.json().catch(() => null)) as T | { error: ApiError } | null;
  if (!response.ok || !body) {
    const error = body && typeof body === "object" && "error" in body ? body.error : null;
    throw new RequestError(error?.code ?? "unexpected", error?.message ?? "The server sent an unreadable answer. Please try again.");
  }
  return body as T;
}

const post = <T,>(url: string, data: unknown, signal: AbortSignal) =>
  call<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal });

export const fetchContent = ({ theme, mode, format }: SessionConfig, signal: AbortSignal) =>
  call<Content>(`/api/content/${mode}?${new URLSearchParams({ theme, format, exclude: loadSeen().join(",") })}`, { signal });

export const fetchExercises = ({ mode, format }: SessionConfig, { title, text }: Content, signal: AbortSignal) =>
  post<Exercises>("/api/exercises", { title, text, mode, format }, signal);

export const fetchCorrection = (format: SessionConfig["format"], task: WritingTask, essay: string, signal: AbortSignal) =>
  post<Correction>("/api/correction", { format, task, essay }, signal);

export const fetchCards = (
  request: { deck: "vocabulary"; include: string[]; avoid: string[] } | { deck: "gaps"; mistakes: string[]; avoid: string[] },
  signal: AbortSignal,
) => post<NewCard[]>("/api/cards", request, signal);

export const fetchStatus = (signal: AbortSignal) => call<{ method: "key" | "sign-in" }>("/api/status", { signal });
