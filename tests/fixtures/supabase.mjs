import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const account = "00000000-0000-4000-8000-000000000003";
const user = { id: account, aud: "authenticated", role: "authenticated", email: "test@example.invalid" };
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const blank = { access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
  sub: account, app_metadata: { provider: "google" }, aud: "authenticated", role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600,
})}.fixture`, refresh_token: "fixture-refresh", token_type: "bearer", expires_in: 3600, user };

const db = new PGlite();
await db.exec(`
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema auth;
  create table auth.users(id uuid primary key);
  create function auth.jwt() returns jsonb language sql stable as
        $$ select jsonb_build_object('app_metadata',jsonb_build_object('provider',coalesce(nullif(current_setting('request.jwt.claim.provider',true),''),'google'))) $$;
      create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  grant usage on schema auth to authenticated;
  insert into auth.users values ('${account}');
`);
const dir = new URL("../../supabase/migrations/", import.meta.url);
for (const file of (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort()) {
  await db.exec(await readFile(new URL(file, dir), "utf8"));
}
await db.exec(`
  insert into public.portfolio_instruments values ('PETR4','Petrobras','stock');
  set role authenticated;
  select set_config('request.jwt.claim.sub','${account}',false);
`);

function json(response, value, status = 200) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(value));
}

createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1:3121");
  const { pathname } = url;
  try {
    if (pathname === "/auth/v1/authorize") {
      const redirect = new URL(url.searchParams.get("redirect_to"));
      redirect.searchParams.set("code", "test-only");
      response.writeHead(302, { Location: redirect.href });
      return response.end();
    }
    if (pathname === "/auth/v1/token") return json(response, blank);
    if (request.headers.authorization !== `Bearer ${blank.access_token}`) return json(response, { message: "Unauthenticated" }, 401);
    if (pathname === "/auth/v1/user") return json(response, user);
    if (pathname === "/auth/v1/logout") return json(response, {});
    if (pathname.endsWith("/portfolio_accounts")) {
      await db.query("insert into public.portfolio_accounts values($1) on conflict do nothing", [account]);
      return json(response, null, 201);
    }
    if (pathname.endsWith("/portfolio_instruments")) {
      const result = await db.query("select symbol,name from public.portfolio_instruments");
      return json(response, result.rows);
    }
    if (pathname.endsWith("/portfolio_operations")) {
      const result = await db.query("select * from public.portfolio_operations order by day desc");
      return json(response, result.rows);
    }
    if (pathname.endsWith("/rpc/portfolio_snapshot")) {
      const result = await db.query("select public.portfolio_snapshot() as snapshot");
      return json(response, result.rows[0].snapshot);
    }
    if (pathname.endsWith("/rpc/portfolio_write_operation")) {
      let body = "";
      for await (const chunk of request) body += chunk;
      await db.query("select public.portfolio_write_operation($1::jsonb)", [JSON.stringify(JSON.parse(body).input)]);
      return json(response, null);
    }
    return json(response, { message: "Not found" }, 404);
  } catch (error) {
    return json(response, { message: String(error.message), code: error.code }, 400);
  }
}).listen(3121, "127.0.0.1");
