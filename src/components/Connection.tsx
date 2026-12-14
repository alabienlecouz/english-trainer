"use client";

import { useEffect, useState } from "react";
import { fetchStatus, RequestError } from "@/lib/api";
import { Button } from "./ui";

type Status = { state: "checking" } | { state: "connected"; method: "key" | "sign-in" } | { state: "failed"; code: string; message: string };

const Code = ({ children }: { children: string }) => <code className="rounded bg-sunken px-1.5 py-0.5 font-mono text-sm">{children}</code>;

/** Tells whether Claude can be used, and how to connect. No key is ever typed in the browser. */
export function Connection() {
  const [status, setStatus] = useState<Status>({ state: "checking" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { method } = await fetchStatus(controller.signal);
        if (!controller.signal.aborted) setStatus({ state: "connected", method });
      } catch (error) {
        if (controller.signal.aborted) return;
        setStatus({
          state: "failed",
          code: error instanceof RequestError ? error.code : "unexpected",
          message: error instanceof RequestError ? error.message : "The connection to Claude could not be checked.",
        });
      }
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  if (status.state === "checking") return <p className="mt-6 text-sm text-muted">Checking the connection to Claude</p>;
  if (status.state === "connected") {
    return <p className="mt-6 text-sm text-good">Connected to Claude {status.method === "key" ? "with your API key" : "with your sign-in"}</p>;
  }

  const retry = () => {
    setStatus({ state: "checking" });
    setAttempt((n) => n + 1);
  };

  if (status.code !== "missing_key" && status.code !== "bad_key") {
    return (
      <div role="alert" className="mt-6 flex flex-wrap items-center gap-4 text-sm">
        <p className="text-bad">{status.message}</p>
        <Button variant="quiet" onClick={retry}>Check again</Button>
      </div>
    );
  }

  return (
    <section className="mt-8 rounded-xl border border-line bg-surface p-5">
      <h2 className="text-lg font-semibold">{status.code === "missing_key" ? "Connect your Claude account" : "Claude rejected your sign-in or key"}</h2>
      <p className="mt-1 text-sm text-muted">Claude writes the questions and marks the essays, on your own account. Choose one way:</p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <div>
          <h3 className="font-semibold">Sign in from a terminal</h3>
          <p className="mt-1">Install the <a href="https://github.com/anthropics/anthropic-cli" target="_blank" rel="noreferrer" className="underline underline-offset-2">ant tool</a>, then run <Code>ant auth login</Code></p>
        </div>
        <div>
          <h3 className="font-semibold">Use an API key</h3>
          <p className="mt-1"><a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer" className="underline underline-offset-2">Create a key</a>, add it to <Code>.env.local</Code> as <Code>ANTHROPIC_API_KEY</Code>, then restart the app</p>
        </div>
      </div>
      <div className="mt-5"><Button variant="quiet" onClick={retry}>Check again</Button></div>
    </section>
  );
}
