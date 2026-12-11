import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { collectQuotes, marketDay } from "../lib/portfolio/daily-quotes.ts";

const alice = "00000000-0000-4000-8000-000000000001";
const bob = "00000000-0000-4000-8000-000000000002";

test("Postgres calcula operações, isola contas, reverte correção inválida e impede duplicatas", async () => {
  const db = new PGlite();
  try {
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
      grant usage on schema auth to authenticated,anon;
      insert into auth.users values ('${alice}'),('${bob}');
    `);
    const dir = new URL("../supabase/migrations/", import.meta.url);
    const migrations = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort();
    assert.ok(migrations.length);
    for (const name of migrations) await db.exec(await readFile(new URL(name, dir), "utf8"));
    await db.exec(`
      insert into public.portfolio_instruments values ('PETR4','Petrobras','stock');
      insert into public.portfolio_trading_days values ('2026-11-03');
      insert into public.portfolio_daily_quotes(symbol,day,cents,quoted_at)
        values ('PETR4','2026-11-03',2500,'2026-11-03T20:10:00Z');
      set role anon;
    `);
    await assert.rejects(db.query("select * from public.portfolio_positions"), /permission denied/);
    await db.exec("reset role; set role authenticated");
    const signIn = async (id: string) => db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    const id = (n: number) => `00000000-0000-4000-8001-${String(n).padStart(12, "0")}`;
    const write = (n: number, fields: Record<string, unknown>) => db.query("select public.portfolio_write_operation($1::jsonb)", [
      JSON.stringify({ mode: "create", id: id(n), day: `2026-10-0${n}`, symbol: "PETR4", sequence: 0, fee: 0, ...fields }),
    ]);
    const read = async () => (await db.query<{ quantity: number; cost: string }>(
      "select quantity::integer,cost::text from public.portfolio_positions")).rows;
    await signIn(alice);
    await db.query("select set_config('request.jwt.claim.provider','email',false)");
    await assert.rejects(write(1, { kind: "opening", quantity: 10, price: "20.00" }), /sessão inválida/);
    await db.query("select set_config('request.jwt.claim.provider','google',false)");
    await write(1, { kind: "opening", quantity: 10, price: "20.00" });
    const purchase = { kind: "buy", quantity: 5, price: 30, fee: 10 };
    await write(2, purchase);
    await write(2, purchase);
    await write(3, { kind: "sell", quantity: 5, price: 25 });
    await write(4, { kind: "split", numerator: 2, denominator: 1 });
    assert.deepEqual(await read(), [{ quantity: 20, cost: "240.00000000" }]);
    await assert.rejects(write(3, { mode: "edit", kind: "sell", quantity: 16, price: 25 }), /venda superior/);
    await assert.rejects(write(5, { kind: "split", numerator: 1, denominator: 3 }), /fração/);
    await assert.rejects(write(1, { mode: "delete" }), /evento sem posição/);
    assert.deepEqual(await read(), [{ quantity: 20, cost: "240.00000000" }]);
    assert.equal((await db.query("select id from public.portfolio_operations")).rows.length, 4);
    assert.match(JSON.stringify((await db.query("select public.portfolio_snapshot()")).rows), /2500/);

    await signIn(bob);
    assert.deepEqual(await read(), []);
    assert.equal((await db.query("select * from public.portfolio_daily_quotes")).rows.length, 0);
    await assert.rejects(write(3, { mode: "delete" }), /não encontrado/);
    await assert.rejects(db.query("insert into public.portfolio_accounts(owner) values ($1)", [alice]), /row-level security/);
    await assert.rejects(db.query("select public.portfolio_claim_run('2026-11-03', now())"), /permission denied/);
    await db.exec("reset role; set role service_role");
    const first = await db.query<{ claimed: boolean }>("select public.portfolio_claim_run('2026-11-03', now()+interval '1 minute') as claimed");
    const concurrent = await db.query<{ claimed: boolean }>("select public.portfolio_claim_run('2026-11-03', now()+interval '1 minute') as claimed");
    assert.equal(first.rows[0].claimed, true);
    assert.equal(concurrent.rows[0].claimed, false);
    const reservation = await db.query<{ reserved: boolean }>("select public.portfolio_reserve_quote('2026-11-03','PETR4') as reserved");
    assert.equal(reservation.rows[0].reserved, true);
  } finally {
    await db.close();
  }
});

test("coleta serial usa o pregão de Brasília, ignora duplicata e preserva a cobertura parcial", async () => {
  assert.equal(marketDay(new Date("2026-12-02T01:00:00Z")), "2026-12-01");
  const stored: string[] = [];
  const attempted: string[] = [];
  const result = await collectQuotes("2026-12-01", ["PETR4", "PETR4", "MXRF11", "VALE3", "ITUB4"], async (symbol) => {
    if (symbol === "VALE3") throw new Error("upstream");
    return { cents: 2340, time: symbol === "MXRF11" ? "2026-11-30T20:00:00Z" : "2026-12-01T20:00:00Z" };
  }, async (symbol) => {
    attempted.push(symbol);
    return symbol !== "ITUB4";
  }, async (symbol) => { stored.push(symbol); }, () => true);
  assert.deepEqual(attempted, ["PETR4", "MXRF11", "VALE3", "ITUB4"]);
  assert.deepEqual(stored, ["PETR4"]);
  assert.deepEqual(result, { saved: 1, failed: 2, deferred: 1 });
});
