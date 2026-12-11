import { sessionClient } from "../../../lib/supabase/server";
import { portfolioOrigin } from "../../../lib/supabase/origin";

export async function POST(request: Request) {
  const origin = portfolioOrigin(request);
  if (!origin || request.headers.get("origin") !== origin) {
    return new Response(null, { status: 403 });
  }
  const client = await sessionClient();
  const result = await client?.auth.signOut({ scope: "local" });
  return Response.redirect(new URL(result?.error ? "/carteira?sair=falhou" : "/", origin), 303);
}
