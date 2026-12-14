import { z } from "zod";
import { FORMATS, MODES } from "@/lib/config";
import { generateExercises } from "@/lib/server/claude";
import { handle } from "@/lib/server/http";

export const maxDuration = 300;

const Body = z.object({
  title: z.string().min(1).max(500),
  text: z.string().min(200).max(40_000),
  mode: z.enum(MODES),
  format: z.enum(FORMATS),
});

export const POST = (request: Request) =>
  handle(request, async () => generateExercises(Body.parse(await request.json()), request.signal));
