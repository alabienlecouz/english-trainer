import { z } from "zod";
import { ESSAY_CHAR_LIMIT, ESSAY_FLOOR, FORMATS } from "@/lib/config";
import { correctEssay } from "@/lib/server/claude";
import { handle } from "@/lib/server/http";
import { countWords } from "@/lib/text";

export const maxDuration = 300;

const Body = z.object({
  format: z.enum(FORMATS),
  task: z.object({ prompt: z.string().min(1).max(2000), points: z.array(z.string().max(500)).max(5) }),
  essay: z.string().max(ESSAY_CHAR_LIMIT).refine((text) => countWords(text) >= ESSAY_FLOOR),
});

export const POST = (request: Request) =>
  handle(request, async () => correctEssay(Body.parse(await request.json()), request.signal));
