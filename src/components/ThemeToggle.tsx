"use client";

export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("et.theme", next);
    } catch {
      // Private browsing: the choice simply lasts until the page is closed.
    }
  };

  return (
    <button type="button" onClick={toggle} aria-label="Switch between light and dark mode" title="Light / dark" className="grid size-10 place-items-center rounded-md text-muted hover:bg-sunken hover:text-ink">
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
        <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10 3a7 7 0 0 1 0 14Z" fill="currentColor" />
      </svg>
    </button>
  );
}
