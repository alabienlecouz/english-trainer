import type { Metadata } from "next";
import { Figtree, Literata } from "next/font/google";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import "./globals.css";

const ui = Figtree({ variable: "--font-ui", subsets: ["latin"] });
const reading = Literata({ variable: "--font-reading", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "English Trainer", template: "%s · English Trainer" },
  description: "Reading, listening and writing practice for TOEFL and IELTS.",
};

/** Runs before the first paint so that dark mode never flashes white. */
const themeScript = `try{var t=localStorage.getItem("et.theme");document.documentElement.dataset.theme=t==="dark"||t==="light"?t:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${ui.variable} ${reading.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" className="text-lg font-bold tracking-tight">English Trainer</Link>
          <nav className="flex items-center gap-1">
            <Link href="/cards" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:bg-sunken hover:text-ink">
              Flashcards
            </Link>
            <Link href="/progress" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:bg-sunken hover:text-ink">
              Progress
            </Link>
            <ThemeToggle />
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-5 pb-20">{children}</main>
      </body>
    </html>
  );
}
