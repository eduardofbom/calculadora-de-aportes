import { sessionClient } from "../../../lib/supabase/server";
import { portfolioOrigin } from "../../../lib/supabase/origin";

export async function GET(request: Request) {
  const origin = portfolioOrigin(request);
  const client = await sessionClient();
  const code = new URL(request.url).searchParams.get("code");
  if (origin && client && code) {
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return Response.redirect(new URL("/carteira", origin));
  }
  return Response.redirect(new URL("/?login=falhou", origin ?? request.url));
}
