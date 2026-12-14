import { checkConnection } from "@/lib/server/claude";
import { handle } from "@/lib/server/http";

export const GET = (request: Request) => handle(request, () => checkConnection(request.signal));
