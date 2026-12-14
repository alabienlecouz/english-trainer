"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchContent, fetchExercises, RequestError } from "@/lib/api";
import { FORMAT_LABEL, themeLabel } from "@/lib/config";
import { mistakeCards } from "@/lib/cards";
import { addCards, loadSession, markSeen, saveHistory, saveSession, type SessionState, type Step } from "@/lib/storage";
import { formatClock } from "@/lib/text";
import type { SessionConfig } from "@/lib/types";
import { ArticleView } from "./ArticleView";
import { Quiz } from "./Quiz";
import { Summary } from "./Summary";
import { Button, buttonClass, ErrorNote, Spinner } from "./ui";
import { VideoView } from "./VideoView";
import { Writing } from "./Writing";

const errorText = (error: unknown) =>
  error instanceof RequestError ? error.message : "Something went wrong. Please try again.";

const sameConfig = (a: SessionConfig, b: SessionConfig) => a.theme === b.theme && a.mode === b.mode && a.format === b.format;

function restore(config: SessionConfig): SessionState | null {
  const saved = loadSession();
  return saved?.content && saved.step !== "done" && sameConfig(saved.config, config) ? saved : null;
}

export function Trainer({ config: initialConfig }: { config: SessionConfig }) {
  // Kept stable: a new object on re-render would cancel and resend paid requests.
  const [config] = useState(initialConfig);
  const [session, setSession] = useState<SessionState | null>(() => restore(config));
  const [contentError, setContentError] = useState<string | null>(null);
  const [exerciseError, setExerciseError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [exerciseAttempt, setExerciseAttempt] = useState(0);
  const playerFailures = useRef(0);

  const update = useCallback((patch: Partial<SessionState>) => {
    setSession((current) => (current ? { ...current, ...patch } : current));
  }, []);

  useEffect(() => {
    if (session) saveSession(session);
  }, [session]);

  // Load the article or video. The zero timeout lets React's development
  // double-mount cancel the first run before any request is sent.
  const needsContent = !session;
  useEffect(() => {
    if (!needsContent) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const content = await fetchContent(config, controller.signal);
        if (controller.signal.aborted) return;
        markSeen(content.id);
        setSession({ id: crypto.randomUUID(), config, step: "media", seconds: 0, content, answers: [], submitted: false, draft: "" });
      } catch (error) {
        if (!controller.signal.aborted) setContentError(errorText(error));
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [config, needsContent, attempt]);

  // Prepare the exercises in the background while the learner reads or listens.
  const content = session?.content;
  const needsExercises = Boolean(session && !session.exercises);
  useEffect(() => {
    if (!content || !needsExercises) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const exercises = await fetchExercises(config, content, controller.signal);
        if (!controller.signal.aborted) update({ exercises, answers: exercises.questions.map(() => null) });
      } catch (error) {
        if (!controller.signal.aborted) setExerciseError(errorText(error));
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [config, content, needsExercises, exerciseAttempt, update]);

  const step = session?.step;
  useEffect(() => {
    if (step !== "media") return;
    const timer = setInterval(() => {
      if (!document.hidden || config.mode === "listening") {
        setSession((current) => (current ? { ...current, seconds: current.seconds + 1 } : current));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [step, config.mode]);

  const loadAnother = () => {
    saveSession(null);
    setContentError(null);
    setExerciseError(null);
    setSession(null);
    setAttempt((n) => n + 1);
  };

  const chooseAnother = () => {
    playerFailures.current = 0;
    loadAnother();
  };

  const goTo = (next: Step) => {
    update({ step: next });
    window.scrollTo({ top: 0 });
  };

  const record = (state: SessionState) => {
    if (!state.exercises) return;
    saveHistory({
      id: state.id, date: new Date().toISOString(), ...config,
      title: state.content.title, url: state.content.url, seconds: state.seconds,
      quizScore: state.exercises.questions.filter((q, i) => q.correctIndex === state.answers[i]).length,
      quizTotal: state.exercises.questions.length,
      writingScore: state.correction?.overall, writingMax: state.correction?.overallMax,
    });
  };

  const save = (patch: Partial<SessionState>) => {
    if (!session) return;
    update(patch);
    record({ ...session, ...patch });
  };

  if (!session) {
    return (
      <div className="pt-16">
        {contentError ? (
          <ErrorNote message={contentError}>
            <Button onClick={loadAnother}>Try again</Button>
            <Link href="/" className={buttonClass("quiet")}>Change topic</Link>
          </ErrorNote>
        ) : (
          <Spinner label={config.mode === "reading" ? "Finding an article for you" : "Finding a video with English captions"} />
        )}
      </div>
    );
  }

  const { exercises } = session;
  const steps: { id: Step; label: string }[] = [
    { id: "media", label: config.mode === "reading" ? "Read" : "Listen" },
    { id: "quiz", label: "Questions" },
    { id: "writing", label: "Writing" },
    { id: "done", label: "Results" },
  ];
  const current = steps.findIndex((s) => s.id === session.step);

  const pending = exerciseError ? (
    <ErrorNote message={exerciseError}>
      <Button onClick={() => { setExerciseError(null); setExerciseAttempt((n) => n + 1); }}>Try again</Button>
    </ErrorNote>
  ) : (
    <Spinner label="Claude is writing your questions" />
  );

  return (
    <>
      <div className="sticky top-0 z-10 -mx-5 flex items-center justify-between gap-4 border-b border-line bg-bg px-5 py-3 text-sm">
        <ol className="flex gap-4 sm:gap-6">
          {steps.map((s, i) => (
            <li key={s.id} aria-current={i === current ? "step" : undefined} className={i === current ? "font-semibold text-accent" : i < current ? "text-ink max-sm:hidden" : "text-muted max-sm:hidden"}>
              {s.label}
            </li>
          ))}
        </ol>
        <p className="flex items-center gap-4 text-muted">
          <span className="max-md:hidden">{FORMAT_LABEL[config.format]}, {themeLabel(config.theme)}</span>
          <span role="timer" aria-label="Time spent" className="tabular-nums">{formatClock(session.seconds)}</span>
        </p>
      </div>

      <div key={session.step} className="animate-stage pt-8">
        {session.step === "media" && (
          <>
            {session.content.kind === "reading" ? (
              <ArticleView article={session.content} />
            ) : (
              <VideoView
                video={session.content}
                onUnplayable={() => {
                  // Some videos only refuse to play once embedded: move on, within reason.
                  if (++playerFailures.current <= 3) loadAnother();
                }}
              />
            )}
            <div className="mx-auto mt-10 max-w-[68ch] space-y-5 border-t border-line pt-6">
              {exercises ? <p className="text-good" role="status">Your questions are ready.</p> : pending}
              <div className="flex flex-wrap gap-3">
                <Button disabled={!exercises} onClick={() => goTo("quiz")}>Go to the questions</Button>
                <Button variant="quiet" onClick={chooseAnother}>{config.mode === "reading" ? "Another article" : "Another video"}</Button>
              </div>
            </div>
          </>
        )}
        {session.step === "quiz" && exercises && (
          <Quiz
            content={session.content}
            questions={exercises.questions}
            answers={session.answers}
            submitted={session.submitted}
            onAnswer={(index, choice) => update({ answers: session.answers.map((a, i) => (i === index ? choice : a)) })}
            onSubmit={() => save({ submitted: true })}
            onContinue={() => goTo("writing")}
          />
        )}
        {session.step === "writing" && exercises && (
          <Writing
            format={config.format}
            task={exercises.writing}
            draft={session.draft}
            correction={session.correction}
            onDraft={(draft) => update({ draft })}
            onCorrection={(correction) => {
              save({ correction });
              addCards(mistakeCards(correction.errors, session.draft));
            }}
            onFinish={() => goTo("done")}
          />
        )}
        {session.step === "done" && exercises && <Summary session={session} exercises={exercises} onAgain={chooseAnother} />}
      </div>
    </>
  );
}
