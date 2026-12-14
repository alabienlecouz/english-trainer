import type { Content, Question, QuestionType } from "@/lib/types";
import { Prose } from "./ArticleView";
import { Button } from "./ui";

const TYPE_LABEL: Record<QuestionType, string> = {
  main_idea: "Main idea", detail: "Detail", vocabulary: "Vocabulary in context", inference: "Inference",
};

export function Quiz({ content, questions, answers, submitted, onAnswer, onSubmit, onContinue }: {
  content: Content;
  questions: Question[];
  answers: (number | null)[];
  submitted: boolean;
  onAnswer: (question: number, option: number) => void;
  onSubmit: () => void;
  onContinue: () => void;
}) {
  const answered = answers.filter((a) => a !== null).length;
  const score = questions.filter((q, i) => q.correctIndex === answers[i]).length;
  const reading = content.kind === "reading";

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight" aria-live="polite">
        {submitted ? `You got ${score} out of ${questions.length}` : "Questions"}
      </h1>

      {(reading || submitted) && (
        <details className="mt-5 rounded-xl border border-line bg-surface">
          <summary className="cursor-pointer px-5 py-3 font-medium">{reading ? "Show the article" : "Show the transcript"}</summary>
          <div className="max-h-[60vh] overflow-y-auto border-t border-line p-5"><Prose text={content.text} /></div>
        </details>
      )}

      <ol className="mt-8 space-y-10">
        {questions.map((question, qi) => (
          <li key={qi}>
            <fieldset disabled={submitted}>
              <legend className="text-lg font-semibold">
                <span className="mb-1 block text-sm font-medium text-muted">{qi + 1}. {TYPE_LABEL[question.type]}</span>
                {question.question}
              </legend>
              <div className="mt-4 space-y-2.5">
                {question.options.map((option, oi) => {
                  const chosen = answers[qi] === oi;
                  const correct = question.correctIndex === oi;
                  const tone = !submitted
                    ? "border-line bg-surface hover:border-accent has-checked:border-accent has-checked:bg-accent-soft"
                    : correct ? "border-good bg-good-soft" : chosen ? "border-bad bg-bad-soft" : "border-line bg-surface";
                  return (
                    <label key={oi} className={`block rounded-lg border px-4 py-3 transition-colors ${tone} ${submitted ? "!cursor-default" : ""}`}>
                      <input type="radio" name={`question-${qi}`} checked={chosen} onChange={() => onAnswer(qi, oi)} className="sr-only" />
                      <span className="flex justify-between gap-4">
                        <span>{option.text}</span>
                        {submitted && (correct || chosen) && (
                          <strong className={`shrink-0 text-sm ${correct ? "text-good" : "text-bad"}`}>{correct ? (chosen ? "Correct" : "Right answer") : "Your answer"}</strong>
                        )}
                      </span>
                      {submitted && <span className="mt-1.5 block text-[15px] text-muted">{option.explanation}</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {submitted && <p className="mt-3 text-[15px]"><span className="font-semibold">In the {reading ? "article" : "video"}:</span> <q className="font-serif">{question.evidence}</q></p>}
          </li>
        ))}
      </ol>

      <div className="mt-10 flex flex-wrap items-center gap-4 border-t border-line pt-6">
        {submitted ? (
          <Button onClick={onContinue}>Continue to writing</Button>
        ) : (
          <>
            <Button disabled={answered < questions.length} onClick={() => { onSubmit(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Check my answers</Button>
            <p className="text-muted">{answered} of {questions.length} answered</p>
          </>
        )}
      </div>
    </div>
  );
}
