import type { Article, Content } from "@/lib/types";

export function Prose({ text }: { text: string }) {
  return (
    <div className="space-y-5 font-serif text-[1.1875rem] leading-[1.75]">
      {text.split("\n\n").map((block, i) =>
        block.startsWith("## ") ? (
          <h2 key={i} className="pt-3 font-sans text-xl font-semibold">{block.slice(3)}</h2>
        ) : (
          <p key={i}>{block}</p>
        ),
      )}
    </div>
  );
}

export function SourceLine({ content }: { content: Content }) {
  return (
    <p className="text-sm text-muted">
      <a href={content.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-ink">{content.source}</a>
      {content.kind === "reading" ? `, ${content.wordCount} words` : `, ${Math.round(content.durationSeconds / 60)} minutes`}
      {content.kind === "reading" && content.published && `, ${new Date(content.published).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`}
      {content.source === "Wikipedia" && ", shortened, CC BY-SA 4.0"}
    </p>
  );
}

export function ArticleView({ article }: { article: Article }) {
  return (
    <article className="mx-auto max-w-[68ch]">
      <h1 className="font-serif text-3xl font-semibold text-balance sm:text-4xl">{article.title}</h1>
      <div className="mt-3 mb-8"><SourceLine content={article} /></div>
      <Prose text={article.text} />
    </article>
  );
}
