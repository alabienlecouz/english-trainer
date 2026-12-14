"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { FORMAT_LABEL, THEMES, type ExamFormat, type Mode, type ThemeId } from "@/lib/config";
import { saveSession, useSavedSession } from "@/lib/storage";
import { Button, buttonClass } from "./ui";

const MODES: { id: Mode; label: string; blurb: string }[] = [
  { id: "reading", label: "Reading", blurb: "An article of 600 to 800 words" },
  { id: "listening", label: "Listening", blurb: "A video of 4 to 10 minutes" },
];

const FORMATS: { id: ExamFormat; label: string; blurb: string }[] = [
  { id: "toefl", label: "TOEFL style", blurb: "University English, with an email or a class discussion to write" },
  { id: "ielts", label: "IELTS style", blurb: "Academic, with inference and argument" },
];

function Choices<T extends string>({ name, legend, options, value, onChange, columns }: {
  name: string;
  legend: string;
  options: readonly { id: T; label: string; blurb: string }[];
  value: T;
  onChange: (value: T) => void;
  columns: string;
}) {
  return (
    <fieldset>
      <legend className="mb-3 text-lg font-semibold">{legend}</legend>
      <div className={`grid gap-3 ${columns}`}>
        {options.map((option) => (
          <label key={option.id} className="rounded-xl border border-line bg-surface p-4 transition hover:border-accent has-checked:border-accent has-checked:bg-accent-soft">
            <input type="radio" name={name} value={option.id} checked={value === option.id} onChange={() => onChange(option.id)} className="sr-only" />
            <span className="block font-semibold">{option.label}</span>
            <span className="mt-1 block text-sm text-muted">{option.blurb}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SessionPicker() {
  const router = useRouter();
  const saved = useSavedSession();
  const [theme, setTheme] = useState<ThemeId>("finance");
  const [mode, setMode] = useState<Mode>("reading");
  const [format, setFormat] = useState<ExamFormat>("toefl");

  const start = (event: FormEvent) => {
    event.preventDefault();
    saveSession(null);
    router.push(`/train?${new URLSearchParams({ theme, mode, format })}`);
  };

  return (
    <>
      {saved && saved.step !== "done" && (
        <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-sunken p-5">
          <div className="min-w-0">
            <h2 className="font-semibold">You have a session in progress</h2>
            <p className="mt-1 truncate text-sm text-muted">{FORMAT_LABEL[saved.config.format]}: {saved.content.title}</p>
          </div>
          <div className="flex gap-3">
            <Button variant="quiet" onClick={() => saveSession(null)}>Discard</Button>
            <Link href={`/train?${new URLSearchParams({ ...saved.config })}`} className={buttonClass()}>Resume</Link>
          </div>
        </section>
      )}
      <form onSubmit={start} className="mt-10 space-y-9">
        <Choices name="theme" legend="Topic" options={THEMES} value={theme} onChange={setTheme} columns="sm:grid-cols-2" />
        <div className="grid gap-9 lg:grid-cols-2">
          <Choices name="mode" legend="Practice" options={MODES} value={mode} onChange={setMode} columns="sm:grid-cols-2" />
          <Choices name="format" legend="Exam" options={FORMATS} value={format} onChange={setFormat} columns="sm:grid-cols-2" />
        </div>
        <Button type="submit" className="w-full sm:w-auto sm:px-10">Start session</Button>
      </form>
    </>
  );
}
