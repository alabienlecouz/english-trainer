import { z } from "zod";
import { FORMATS, THEME_IDS } from "@/lib/config";
import { handle, readExclude } from "@/lib/server/http";
import { findArticle } from "@/lib/server/reading";

const Query = z.object({ theme: z.enum(THEME_IDS), format: z.enum(FORMATS) });

export const GET = (request: Request) =>
  handle(request, async () => {
    const params = new URL(request.url).searchParams;
    const { theme, format } = Query.parse(Object.fromEntries(params));
    return findArticle(theme, format, readExclude(params));
  });
