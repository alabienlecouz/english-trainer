import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-accent text-on-accent hover:opacity-90",
  quiet: "border border-line bg-surface text-ink hover:bg-sunken",
};

export const buttonClass = (variant: keyof typeof VARIANTS = "primary") =>
  `inline-flex min-h-11 items-center justify-center rounded-lg px-5 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTS[variant]}`;

export function Button({ variant, className = "", ...props }: ComponentProps<"button"> & { variant?: keyof typeof VARIANTS }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />;
}

export function Spinner({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-3 text-muted">
      <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-line border-t-accent" aria-hidden />
      {label}
    </p>
  );
}

export function ErrorNote({ message, children }: { message: string; children?: React.ReactNode }) {
  return (
    <div role="alert" className="rounded-xl bg-bad-soft p-5">
      <p className="font-medium text-bad">{message}</p>
      {children && <div className="mt-4 flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}
