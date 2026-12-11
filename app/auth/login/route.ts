import { sessionClient } from "../../../lib/supabase/server";
import { portfolioOrigin } from "../../../lib/supabase/origin";

export async function GET(request: Request) {
  const client = await sessionClient();
  const origin = portfolioOrigin(request);
  if (!client || !origin) return Response.redirect(new URL("/?login=indisponivel", origin ?? request.url));
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: new URL("/auth/callback", origin).toString() },
  });
  return Response.redirect(error || !data.url ? new URL("/?login=falhou", origin) : data.url);
}
