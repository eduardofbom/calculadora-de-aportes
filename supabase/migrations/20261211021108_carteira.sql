create schema if not exists portfolio_private;
revoke all on schema portfolio_private from public;
grant usage on schema portfolio_private to authenticated;

create table public.portfolio_accounts (
  owner uuid primary key references auth.users(id) on delete cascade
);

create table public.portfolio_instruments (
  symbol text primary key check (symbol ~ '^[A-Z0-9]{4,12}$'),
  name text not null,
  kind text not null check (kind in ('stock','fii'))
);

create table public.portfolio_operations (
  owner uuid not null references public.portfolio_accounts(owner) on delete cascade,
  id uuid not null,
  symbol text not null references public.portfolio_instruments(symbol),
  day date not null,
  sequence int not null check (sequence between 0 and 9999),
  kind text not null check (kind in ('opening','buy','sell','split','bonus')),
  quantity int check (quantity between 1 and 1000000000),
  price numeric check (price between 0 and 1000000000 and scale(price) <= 8),
  fee numeric not null check (fee between 0 and 1000000000 and scale(fee) <= 2),
  numerator int check (numerator between 1 and 1000000),
  denominator int check (denominator between 1 and 1000000),
  primary key (owner,id),
  unique (owner,symbol,day,sequence),
  check ((kind='split' and quantity is null and price is null and fee=0 and numerator is not null and denominator is not null)
    or (kind<>'split' and quantity is not null and price is not null and numerator is null and denominator is null
      and (kind not in ('buy','sell') or price>0) and (kind in ('buy','sell') or fee=0)))
);

create table public.portfolio_positions (
  owner uuid not null references public.portfolio_accounts(owner) on delete cascade,
  symbol text not null references public.portfolio_instruments(symbol),
  quantity bigint not null check (quantity between 0 and 1000000000),
  cost numeric(30,8) not null check (cost>=0),
  opening_day date,
  primary key (owner,symbol)
);
create index portfolio_positions_active on public.portfolio_positions(symbol) where quantity>0;

create table public.portfolio_trading_days (day date primary key);
create table public.portfolio_daily_quotes (
  symbol text not null references public.portfolio_instruments(symbol),
  day date not null references public.portfolio_trading_days(day),
  cents bigint not null check (cents>=0),
  quoted_at timestamptz not null,
  fetched_at timestamptz not null default now(),
  primary key (symbol,day),
  check ((quoted_at at time zone 'America/Sao_Paulo')::date=day)
);
create table public.portfolio_runs (
  day date primary key references public.portfolio_trading_days(day),
  lease_until timestamptz not null,
  finished_at timestamptz,
  failed int
);
create table public.portfolio_quote_attempts (
  id bigint generated always as identity primary key,
  day date not null,
  symbol text not null
);
create index portfolio_quote_attempts_day on public.portfolio_quote_attempts(day);

alter table public.portfolio_accounts enable row level security;
alter table public.portfolio_instruments enable row level security;
alter table public.portfolio_operations enable row level security;
alter table public.portfolio_positions enable row level security;
alter table public.portfolio_trading_days enable row level security;
alter table public.portfolio_daily_quotes enable row level security;
alter table public.portfolio_runs enable row level security;
alter table public.portfolio_quote_attempts enable row level security;

revoke all on public.portfolio_accounts,public.portfolio_instruments,public.portfolio_operations,
  public.portfolio_positions,public.portfolio_trading_days,public.portfolio_daily_quotes,
  public.portfolio_runs,public.portfolio_quote_attempts from public,anon,authenticated;
grant select on public.portfolio_accounts,public.portfolio_instruments,public.portfolio_operations,
  public.portfolio_positions,public.portfolio_trading_days,public.portfolio_daily_quotes to authenticated;
grant insert(owner) on public.portfolio_accounts to authenticated;
grant select on public.portfolio_positions,public.portfolio_daily_quotes,public.portfolio_trading_days,
  public.portfolio_instruments,public.portfolio_runs to service_role;
grant insert,update on public.portfolio_runs to service_role;
grant insert on public.portfolio_daily_quotes to service_role;
grant insert,update on public.portfolio_instruments,public.portfolio_trading_days to service_role;

create function portfolio_private.google_owner() returns uuid
language sql stable security invoker set search_path='' as $$
  select case when auth.jwt()->'app_metadata'->>'provider'='google' then auth.uid() end;
$$;
revoke all on function portfolio_private.google_owner() from public,anon;
grant execute on function portfolio_private.google_owner() to authenticated;

create policy portfolio_self on public.portfolio_accounts for select to authenticated using ((select portfolio_private.google_owner())=owner);
create policy portfolio_create_self on public.portfolio_accounts for insert to authenticated with check ((select portfolio_private.google_owner())=owner);
create policy portfolio_operations_self on public.portfolio_operations for select to authenticated using ((select portfolio_private.google_owner())=owner);
create policy portfolio_positions_self on public.portfolio_positions for select to authenticated using ((select portfolio_private.google_owner())=owner);
create policy portfolio_instruments_read on public.portfolio_instruments for select to authenticated using (true);
create policy portfolio_calendar_read on public.portfolio_trading_days for select to authenticated using (true);
create policy portfolio_quotes_self on public.portfolio_daily_quotes for select to authenticated using (
  exists(select 1 from public.portfolio_positions p where p.owner=(select portfolio_private.google_owner()) and p.symbol=portfolio_daily_quotes.symbol)
);

create function portfolio_private.write_operation(input jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  uid uuid := portfolio_private.google_owner();
  item public.portfolio_operations;
  existing public.portfolio_operations;
  operation_id uuid := (input->>'id')::uuid;
  asset text := input->>'symbol';
  held bigint := 0;
  basis numeric := 0;
  multiplied bigint;
  opening date;
  seen boolean := false;
  mode text := input->>'mode';
begin
  if uid is null then raise exception 'VA01 sessão inválida'; end if;
  if mode is null or mode not in ('create','edit','delete') then raise exception 'VA01 operação inválida'; end if;

  insert into public.portfolio_accounts(owner) values(uid) on conflict do nothing;
  perform 1 from public.portfolio_accounts a where a.owner=uid for update;
  select * into existing from public.portfolio_operations o where o.owner=uid and o.id=operation_id;
  if mode in ('edit','delete') then
    if existing.id is null then raise exception 'VA01 lançamento não encontrado'; end if;
    asset := existing.symbol;
    delete from public.portfolio_operations o where o.owner=uid and o.id=operation_id;
  end if;

  if mode <> 'delete' then
    item := jsonb_populate_record(null::public.portfolio_operations, input);
    item.owner := uid;
    item.id := operation_id;
    item.symbol := asset;
    if item.day > (now() at time zone 'America/Sao_Paulo')::date then
      raise exception 'VA01 data futura';
    end if;
    if mode='create' and existing.id is not null then
      if to_jsonb(item)=to_jsonb(existing) then return; end if;
      raise exception 'VA01 identificador já utilizado';
    end if;
    insert into public.portfolio_operations select (item).*;
  end if;

  for item in select * from public.portfolio_operations o
    where o.owner=uid and o.symbol=asset order by o.day,o.sequence loop
    if item.kind='opening' then
      if seen then raise exception 'VA01 posição inicial precisa ser o primeiro lançamento'; end if;
      opening := item.day;
      held := item.quantity;
      basis := item.quantity * item.price;
    elsif opening=item.day then
      raise exception 'VA01 a posição inicial já representa o fim desse dia';
    elsif item.kind in ('buy','bonus') then
      if item.kind='bonus' and held=0 then raise exception 'VA01 bonificação sem posição'; end if;
      held := held+item.quantity;
      basis := basis+item.quantity*item.price+item.fee;
    elsif item.kind='sell' then
      if held<item.quantity then raise exception 'VA01 venda superior à posição disponível'; end if;
      basis := case when held=item.quantity then 0 else round(basis*(held-item.quantity)/held,8) end;
      held := held-item.quantity;
    else
      if held=0 then raise exception 'VA01 evento sem posição'; end if;
      multiplied := held*item.numerator;
      if multiplied % item.denominator <> 0 then raise exception 'VA01 liquidação de fração ainda indisponível'; end if;
      held := multiplied/item.denominator;
    end if;
    if held>1000000000 then raise exception 'VA01 quantidade excede o limite'; end if;
    seen := true;
  end loop;

  if seen then
    insert into public.portfolio_positions(owner,symbol,quantity,cost,opening_day)
      values(uid,asset,held,round(basis,8),opening)
      on conflict(owner,symbol) do update set quantity=excluded.quantity,cost=excluded.cost,opening_day=excluded.opening_day;
  else
    delete from public.portfolio_positions p where p.owner=uid and p.symbol=asset;
  end if;
end;
$$;
revoke all on function portfolio_private.write_operation(jsonb) from public,anon;
grant execute on function portfolio_private.write_operation(jsonb) to authenticated;

create function public.portfolio_write_operation(input jsonb) returns void
language sql security invoker set search_path='' as $$ select portfolio_private.write_operation(input); $$;
revoke all on function public.portfolio_write_operation(jsonb) from public,anon;
grant execute on function public.portfolio_write_operation(jsonb) to authenticated;

create function public.portfolio_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'asOf', (select max(day) from public.portfolio_trading_days
              where day + time '19:00' <= now() at time zone 'America/Sao_Paulo'),
    'positions', coalesce(jsonb_agg(jsonb_build_object(
      'symbol',p.symbol,'name',i.name,'kind',i.kind,'quantity',p.quantity,
      'cost',p.cost::text,'openingDay',p.opening_day,'quote',q.cents::text,'quoteDay',q.day
    ) order by p.symbol),'[]'::jsonb)
  )
  from public.portfolio_positions p
  join public.portfolio_instruments i on i.symbol=p.symbol
  left join lateral (
    select day,cents from public.portfolio_daily_quotes d where d.symbol=p.symbol order by day desc limit 1
  ) q on true
  where p.owner=(select portfolio_private.google_owner());
$$;
revoke all on function public.portfolio_snapshot() from public,anon;
grant execute on function public.portfolio_snapshot() to authenticated;

create function public.portfolio_reserve_quote(p_day date,p_symbol text) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  perform pg_advisory_xact_lock(470019);
  if (select count(*) from public.portfolio_quote_attempts
      where day>=date_trunc('month',p_day)::date and day<(date_trunc('month',p_day)+interval '1 month')::date)>=800
  then return false; end if;
  insert into public.portfolio_quote_attempts(day,symbol) values(p_day,p_symbol);
  return true;
end;
$$;
grant select,insert on public.portfolio_quote_attempts to service_role;
grant usage on sequence public.portfolio_quote_attempts_id_seq to service_role;
revoke all on function public.portfolio_reserve_quote(date,text) from public,anon,authenticated;
grant execute on function public.portfolio_reserve_quote(date,text) to service_role;

create function public.portfolio_claim_run(p_day date,p_until timestamptz) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
  insert into public.portfolio_runs(day,lease_until) values(p_day,p_until)
  on conflict(day) do update set lease_until=excluded.lease_until, finished_at=null, failed=null
  where portfolio_runs.lease_until<=now();
  return found;
end;
$$;
revoke all on function public.portfolio_claim_run(date,timestamptz) from public,anon,authenticated;
grant execute on function public.portfolio_claim_run(date,timestamptz) to service_role;
