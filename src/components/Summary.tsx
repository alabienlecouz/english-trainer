import Link from "next/link";
import type { SessionState } from "@/lib/storage";
import { formatClock } from "@/lib/text";
import type { Exercises } from "@/lib/types";
import { Button, buttonClass } from "./ui";
import { WordList } from "./Words";
import { scoreLabel } from "./Writing";

export function Summary({ session, exercises, onAgain }: { session: SessionState; exercises: Exercises; onAgain: () => void }) {
  const { config, content, correction } = session;
  const score = exercises.questions.filter((q, i) => q.correctIndex === session.answers[i]).length;
  const results = [
    { label: "Questions", value: `${score} / ${exercises.questions.length}` },
    { label: "Writing", value: correction ? scoreLabel(config.format, correction.overall) : "Skipped" },
    { label: config.mode === "reading" ? "Reading time" : "Listening time", value: formatClock(session.seconds) },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">Session complete</h1>
      <p className="mt-2 text-muted">{content.title}</p>
      <dl className="mt-6 grid gap-6 sm:grid-cols-3">
        {results.map((result) => (
          <div key={result.label}>
            <dt className="text-sm text-muted">{result.label}</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums">{result.value}</dd>
          </div>
        ))}
      </dl>
      <section className="mt-12">
        <h2 className="text-xl font-semibold">Five expressions to keep</h2>
        <WordList items={exercises.vocabulary} from={() => content.title} />
      </section>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={onAgain}>Same settings, new {config.mode === "reading" ? "article" : "video"}</Button>
        <Link href="/" className={buttonClass("quiet")}>Change topic</Link>
        {Boolean(correction?.errors.length) && <Link href="/cards" className={buttonClass("quiet")}>Practise my mistakes</Link>}
        <Link href="/progress" className={buttonClass("quiet")}>My progress</Link>
      </div>
    </div>
  );
}
