import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { z } from "zod";
import { TrainerLoader } from "@/components/TrainerLoader";
import { FORMATS, MODES, THEME_IDS } from "@/lib/config";

export const metadata: Metadata = { title: "Session" };

const Config = z.object({ theme: z.enum(THEME_IDS), mode: z.enum(MODES), format: z.enum(FORMATS) });

export default async function TrainPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const config = Config.safeParse(await searchParams);
  if (!config.success) redirect("/");
  return <TrainerLoader config={config.data} />;
}
