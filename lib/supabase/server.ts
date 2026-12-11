import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

export async function sessionClient() {
  const config = supabaseConfig();
  if (!config) return null;
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values) store.set(name, value, options);
        } catch {
          // The proxy refreshes cookies before the server renders a page.
        }
      },
    },
  });
}

export async function googleOwner(client: Awaited<ReturnType<typeof sessionClient>>) {
  const identity = await client?.auth.getClaims();
  const claims = identity?.data?.claims;
  const metadata: unknown = claims?.app_metadata;
  if (!claims?.sub || typeof metadata !== "object" || !metadata || !("provider" in metadata)) return null;
  return metadata.provider === "google" ? claims.sub : null;
}
