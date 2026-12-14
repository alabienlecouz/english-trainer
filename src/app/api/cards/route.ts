import { z } from "zod";
import { generateGaps, generateVocabulary } from "@/lib/server/cards";
import { handle } from "@/lib/server/http";

export const maxDuration = 300;

const Terms = z.array(z.string().min(1).max(100));

const Body = z.discriminatedUnion("deck", [
  z.object({ deck: z.literal("vocabulary"), include: Terms.max(10), avoid: Terms.max(200) }),
  z.object({ deck: z.literal("gaps"), mistakes: z.array(z.string().max(300)).max(8), avoid: z.array(z.string().max(400)).max(40) }),
]);

export const POST = (request: Request) =>
  handle(request, async () => {
    const body = Body.parse(await request.json());
    return body.deck === "vocabulary"
      ? generateVocabulary(body.include, body.avoid, request.signal)
      : generateGaps(body.mistakes, body.avoid, request.signal);
  });
