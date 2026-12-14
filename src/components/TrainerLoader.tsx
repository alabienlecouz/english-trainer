"use client";

import dynamic from "next/dynamic";
import type { SessionConfig } from "@/lib/types";
import { Spinner } from "./ui";

/** Client only: the trainer restores an unfinished session from localStorage. */
const Trainer = dynamic(() => import("./Trainer").then((m) => m.Trainer), {
  ssr: false,
  loading: () => <div className="pt-16"><Spinner label="Opening your session" /></div>,
});

export const TrainerLoader = ({ config }: { config: SessionConfig }) => (
  <Trainer key={Object.values(config).join()} config={config} />
);
