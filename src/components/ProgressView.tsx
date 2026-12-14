"use client";

import Link from "next/link";
import { formatLabel, themeLabel } from "@/lib/config";
import { clearAll, useHistory, useWords, type SavedWord } from "@/lib/storage";
import { Button, buttonClass } from "./ui";
import { WordList } from "./Words";
import { scoreLabel } from "./Writing";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export function ProgressView() {
  const history = useHistory();
  const words = useWords();

  if (!history.length && !words.length) {
    return (
      <div className="animate-stage pt-12">
        <h1 className="text-3xl font-bold tracking-tight">Progress</h1>
        <p className="mt-3 mb-6 text-muted">Your scores and saved words will appear here after your first session.</p>
        <Link href="/" className={buttonClass()}>Start a session</Link>
      </div>
    );
  }

  const correct = history.reduce((sum, e) => sum + e.quizScore, 0);
  const total = history.reduce((sum, e) => sum + e.quizTotal, 0);

  return (
    <div className="animate-stage space-y-12 pt-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Progress</h1>
        <p className="mt-2 text-muted">
          {history.length} {history.length === 1 ? "session" : "sessions"}
          {total > 0 && `, ${Math.round((correct / total) * 100)}% of questions right`}, {words.length} saved {words.length === 1 ? "word" : "words"}
        </p>
      </header>

      <section>
        <h2 className="text-xl font-semibold">Sessions</h2>
        {history.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left">
              <thead className="text-sm text-muted">
                <tr className="border-b border-line">
                  {["Date", "Content", "Exam", "Questions", "Writing"].map((h) => <th key={h} scope="col" className="py-2 pr-4 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-b border-line">
                {history.map((entry) => (
                  <tr key={entry.id} className="align-top">
                    <td className="py-3 pr-4 whitespace-nowrap">{dateFormat.format(new Date(entry.date))}</td>
                    <td className="py-3 pr-4">
                      <a href={entry.url} target="_blank" rel="noreferrer" className="font-medium hover:underline">{entry.title}</a>
                      <span className="block text-sm text-muted">{entry.mode === "reading" ? "Reading" : "Listening"}, {themeLabel(entry.theme)}</span>
                    </td>
                    <td className="py-3 pr-4">{formatLabel(entry.format)}</td>
                    <td className="py-3 pr-4 tabular-nums">{entry.quizScore} / {entry.quizTotal}</td>
                    <td className="py-3 whitespace-nowrap tabular-nums">{entry.writingScore === undefined ? "Not done" : scoreLabel(entry.format, entry.writingScore, entry.writingMax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="mt-3 text-muted">No sessions yet.</p>}
      </section>

      <section>
        <h2 className="text-xl font-semibold">My words</h2>
        {words.length ? <WordList items={words} from={(item) => (item as SavedWord).from} /> : <p className="mt-3 text-muted">Save expressions at the end of a session to review them here.</p>}
      </section>

      <Button variant="quiet" onClick={() => { if (window.confirm("Delete all scores, saved words, flashcards and the session in progress? This cannot be undone.")) clearAll(); }}>
        Delete my data
      </Button>
    </div>
  );
}
