"use client";

import { useEffect, useRef, useState } from "react";
import { fetchCorrection, RequestError } from "@/lib/api";
import { ESSAY_CHAR_LIMIT, ESSAY_FLOOR, ESSAY_MAX, ESSAY_MIN, FORMAT_LABEL, type ExamFormat } from "@/lib/config";
import { countWords } from "@/lib/text";
import type { Correction, WritingTask } from "@/lib/types";
import { Button, ErrorNote, Spinner } from "./ui";

export const scoreLabel = (format: ExamFormat, score: number, max = 6) =>
  format === "ielts" ? `Band ${score.toFixed(1)}` : `${score} / ${max}`;

export function Writing({ format, task, draft, correction, onDraft, onCorrection, onFinish }: {
  format: ExamFormat;
  task: WritingTask;
  draft: string;
  correction?: Correction;
  onDraft: (draft: string) => void;
  onCorrection: (correction: Correction) => void;
  onFinish: () => void;
}) {
  const [marking, setMarking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const words = countWords(draft);
  const hint =
    words < ESSAY_MIN ? `${ESSAY_MIN - words} more to reach ${ESSAY_MIN}`
    : words > ESSAY_MAX ? `${words - ESSAY_MAX} over the limit of ${ESSAY_MAX}`
    : "Good length";

  const submit = async () => {
    const controller = new AbortController();
    request.current = controller;
    setMarking(true);
    setError(null);
    try {
      const result = await fetchCorrection(format, task, draft, controller.signal);
      if (controller.signal.aborted) return;
      onCorrection(result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof RequestError ? cause.message : "Something went wrong. Please try again.");
    } finally {
      if (!controller.signal.aborted) setMarking(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">{correction ? "Your essay, marked" : "Writing"}</h1>
      <section className="mt-5 rounded-xl bg-sunken p-5">
        <p className="text-lg whitespace-pre-line">{task.prompt}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">{task.points.map((point) => <li key={point}>{point}</li>)}</ul>
        <p className="mt-3 text-sm font-medium">Write {ESSAY_MIN} to {ESSAY_MAX} words.</p>
      </section>

      {correction ? (
        <Feedback format={format} correction={correction} essay={draft} onFinish={onFinish} />
      ) : (
        <div className="mt-6">
          <label htmlFor="essay" className="font-semibold">Your answer</label>
          <textarea
            id="essay"
            value={draft}
            onChange={(event) => onDraft(event.target.value)}
            disabled={marking}
            maxLength={ESSAY_CHAR_LIMIT}
            rows={13}
            spellCheck={false}
            lang="en"
            aria-describedby="essay-count"
            className="mt-2 block w-full resize-y rounded-xl border border-line bg-surface p-5 font-serif text-lg leading-relaxed disabled:opacity-60"
          />
          <p id="essay-count" className="mt-2 flex justify-between gap-4 text-sm text-muted">
            <span className="font-semibold text-ink tabular-nums">{words} {words === 1 ? "word" : "words"}</span>
            <span className={words >= ESSAY_MIN && words <= ESSAY_MAX ? "text-good" : ""}>{hint}</span>
          </p>
          <div className="mt-6 space-y-5">
            {error && <ErrorNote message={error} />}
            {marking ? <Spinner label="Claude is marking your essay" /> : (
              <div className="flex flex-wrap gap-3">
                <Button disabled={words < ESSAY_FLOOR} onClick={submit}>Mark my essay</Button>
                <Button variant="quiet" onClick={onFinish}>Skip writing</Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Feedback({ format, correction, essay, onFinish }: { format: ExamFormat; correction: Correction; essay: string; onFinish: () => void }) {
  return (
    <div className="animate-stage mt-8 space-y-10">
      <section>
        <p className="text-sm font-medium text-muted">Estimated {FORMAT_LABEL[format]} writing score</p>
        <p className="mt-1 text-5xl font-bold tracking-tight tabular-nums">{scoreLabel(format, correction.overall)}</p>
        <p className="mt-4 text-lg">{correction.summary}</p>
        <p className="mt-2 text-sm text-muted">This is a practice estimate by an AI, not an official result.</p>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Criteria</h2>
        <dl className="mt-4 divide-y divide-line border-y border-line">
          {correction.criteria.map((criterion) => (
            <div key={criterion.key} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[12rem_1fr]">
              <dt className="font-semibold">
                {criterion.label}
                <span className="ml-2 text-muted tabular-nums sm:ml-0 sm:block">{criterion.score} / {correction.criterionMax}</span>
              </dt>
              <dd>{criterion.comment}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="text-xl font-semibold">Corrections</h2>
        {correction.errors.length ? (
          <ul className="mt-4 space-y-5">
            {correction.errors.map((item, i) => (
              <li key={i}>
                <p><span className="sr-only">You wrote: </span><del className="text-bad">{item.original}</del>{" "}<span className="sr-only">Correction: </span><ins className="ml-2 font-semibold text-good no-underline">{item.correction}</ins></p>
                <p className="mt-1 text-[15px] text-muted">{item.explanation}</p>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-muted">No errors found.</p>}
      </section>

      <section>
        <h2 className="text-xl font-semibold">Improved version</h2>
        <p className="mt-4 rounded-xl border border-line bg-surface p-5 font-serif text-lg leading-relaxed whitespace-pre-wrap">{correction.improvedVersion}</p>
        <details className="mt-4">
          <summary className="cursor-pointer font-medium">Compare with your text</summary>
          <p className="mt-3 rounded-xl bg-sunken p-5 font-serif text-lg leading-relaxed whitespace-pre-wrap">{essay}</p>
        </details>
      </section>

      <Button onClick={onFinish}>See my results</Button>
    </div>
  );
}
