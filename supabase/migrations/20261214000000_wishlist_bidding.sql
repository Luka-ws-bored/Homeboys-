alter table public.wishlist_contests
  add column if not exists ends_at timestamptz,
  add column if not exists starting_price_ngn bigint,
  add column if not exists min_increment_ngn bigint not null default 1000,
  add column if not exists current_highest_bid_ngn bigint,
  add column if not exists winner_payment_due_at timestamptz;

update public.wishlist_contests wc
set ends_at = coalesce(wc.ends_at, wc.expires_at),
    starting_price_ngn = coalesce(wc.starting_price_ngn, p.price_naira::bigint)
from public.products p
where p.id = wc.product_id
  and (wc.ends_at is null or wc.starting_price_ngn is null);

alter table public.wishlist_contests
  alter column ends_at set not null,
  alter column starting_price_ngn set not null;

alter table public.wishlist_contests
  drop constraint if exists wishlist_contests_bid_amounts_check;
alter table public.wishlist_contests
  add constraint wishlist_contests_bid_amounts_check
  check (starting_price_ngn > 0 and min_increment_ngn > 0);

create table if not exists public.wishlist_bids (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.wishlist_contests(id) on delete cascade,
  wishlist_id uuid not null,
  amount_ngn bigint not null check (amount_ngn > 0),
  status text not null default 'active'
    check (status in ('active', 'outbid', 'won_pending_payment', 'paid', 'defaulted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  payment_due_at timestamptz,
  payment_order_reference text unique,
  unique (contest_id, wishlist_id)
);

create index if not exists wishlist_bids_contest_ranking
  on public.wishlist_bids(contest_id, amount_ngn desc, created_at asc);

alter table public.wishlist_contests
  add column if not exists winning_bid_id uuid references public.wishlist_bids(id);

alter table public.wishlist_bids enable row level security;
revoke all on public.wishlist_bids from anon, authenticated;
grant all on public.wishlist_bids to service_role;

alter table public.orders
  add column if not exists wishlist_bid_id uuid references public.wishlist_bids(id);

create or replace function public.start_wishlist_contest(
  p_wishlist_id uuid,
  p_product_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_contest_id uuid;
  v_started_at timestamptz;
  v_expires_at timestamptz;
  v_event_id uuid;
  v_new_contest_id uuid;
begin
  perform public.process_wishlist_bid_lots();

  select * into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Product not found';
  end if;
  if lower(trim(coalesce(v_product.status, ''))) = 'sold'
    or coalesce(v_product.is_sold, false)
    or coalesce(v_product.stock_count, 1) <= 0 then
    raise exception 'Garment has already been sold';
  end if;
  if v_product.price_naira <= 0 then
    raise exception 'Invalid starting price';
  end if;
  if not exists (
    select 1 from public.wishlist_items
    where wishlist_id = p_wishlist_id and product_id = p_product_id
  ) then
    raise exception 'not wishlisted';
  end if;

  update public.wishlist_contests
  set status = 'expired'
  where product_id = p_product_id
    and status = 'active'
    and ends_at <= now();

  select id, started_at, ends_at
  into v_contest_id, v_started_at, v_expires_at
  from public.wishlist_contests
  where product_id = p_product_id and status = 'active'
  for update;

  if not found then
    v_started_at := now();
    v_expires_at := v_started_at + interval '30 minutes';
    insert into public.wishlist_contests (
      product_id, started_by, started_at, expires_at, ends_at,
      starting_price_ngn, min_increment_ngn, status
    )
    values (
      p_product_id, p_wishlist_id, v_started_at, v_expires_at, v_expires_at,
      v_product.price_naira::bigint, 1000, 'active'
    )
    on conflict (product_id) where status = 'active' do nothing
    returning id into v_new_contest_id;

    if v_new_contest_id is not null then
      v_contest_id := v_new_contest_id;
      insert into public.wishlist_notification_events (
        product_id, event_type, contest_id
      )
      values (p_product_id, 'contest_started', v_contest_id)
      returning id into v_event_id;

      insert into public.wishlist_notifications (
        event_id, wishlist_id, product_id, event_type, message
      )
      select v_event_id, wi.wishlist_id, p_product_id, 'contest_started',
        'A garment on your wishlist is now being bid on.'
      from public.wishlist_items wi
      where wi.product_id = p_product_id
        and wi.wishlist_id <> p_wishlist_id
      on conflict (event_id, wishlist_id) do nothing;
    else
      select id, started_at, ends_at
      into v_contest_id, v_started_at, v_expires_at
      from public.wishlist_contests
      where product_id = p_product_id and status = 'active';
    end if;
  end if;

  return jsonb_build_object(
    'id', v_contest_id,
    'product_id', p_product_id,
    'started_at', v_started_at,
    'expires_at', v_expires_at,
    'ends_at', v_expires_at,
    'window_minutes', 30,
    'already_active', v_new_contest_id is null
  );
end;
$$;

create or replace function public.place_wishlist_bid(
  p_wishlist_id uuid,
  p_product_id uuid,
  p_amount_ngn bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_contest public.wishlist_contests%rowtype;
  v_bid public.wishlist_bids%rowtype;
  v_previous_highest_bid_id uuid;
  v_minimum bigint;
begin
  select * into v_product
  from public.products
  where id = p_product_id
  for update;

  if not found then
    raise exception 'Product not found';
  end if;
  if lower(trim(coalesce(v_product.status, ''))) = 'sold'
    or coalesce(v_product.is_sold, false)
    or coalesce(v_product.stock_count, 1) <= 0 then
    raise exception 'Garment has already been sold';
  end if;

  select * into v_contest
  from public.wishlist_contests
  where product_id = p_product_id
    and status = 'active'
  for update;

  if not found or v_contest.ends_at <= now() then
    raise exception 'Bidding lot is closed';
  end if;
  if not exists (
    select 1 from public.wishlist_items
    where wishlist_id = p_wishlist_id and product_id = p_product_id
  ) then
    raise exception 'not wishlisted';
  end if;
  if not exists (
    select 1 from public.wishlist_alerts
    where wishlist_id = p_wishlist_id and product_id = p_product_id
      and (nullif(trim(email), '') is not null
        or nullif(trim(instagram), '') is not null)
  ) then
    raise exception 'alert contact required';
  end if;

  v_minimum := case
    when v_contest.current_highest_bid_ngn is null
      then v_contest.starting_price_ngn
    else v_contest.current_highest_bid_ngn + v_contest.min_increment_ngn
  end;
  if p_amount_ngn < v_minimum then
    raise exception 'Bid must be at least % NGN', v_minimum;
  end if;

  select id into v_previous_highest_bid_id
  from public.wishlist_bids
  where contest_id = v_contest.id and status = 'active'
  order by amount_ngn desc, created_at asc
  limit 1
  for update;

  if v_previous_highest_bid_id is not null then
    update public.wishlist_bids
    set status = 'outbid', updated_at = now()
    where id = v_previous_highest_bid_id;
  end if;

  insert into public.wishlist_bids (
    contest_id, wishlist_id, amount_ngn, status, updated_at
  )
  values (v_contest.id, p_wishlist_id, p_amount_ngn, 'active', now())
  on conflict (contest_id, wishlist_id) do update
    set amount_ngn = excluded.amount_ngn,
        status = 'active',
        updated_at = now(),
        payment_due_at = null,
        payment_order_reference = null
  returning * into v_bid;

  update public.wishlist_contests
  set current_highest_bid_ngn = p_amount_ngn
  where id = v_contest.id;

  return jsonb_build_object(
    'id', v_bid.id,
    'contest_id', v_contest.id,
    'amount_ngn', v_bid.amount_ngn,
    'status', v_bid.status,
    'ends_at', v_contest.ends_at,
    'next_minimum_ngn', p_amount_ngn + v_contest.min_increment_ngn
  );
end;
$$;

create or replace function public.process_wishlist_bid_lots()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contest_id uuid;
  v_bid_id uuid;
  v_defaulted_bid_id uuid;
  v_due_at timestamptz;
begin
  for v_contest_id in
    select id from public.wishlist_contests
    where status = 'active' and ends_at <= now()
    for update skip locked
  loop
    select id into v_bid_id
    from public.wishlist_bids
    where contest_id = v_contest_id and status = 'active'
    order by amount_ngn desc, created_at asc
    limit 1
    for update;

    if v_bid_id is null then
      update public.wishlist_contests
      set status = 'expired'
      where id = v_contest_id;
    else
      v_due_at := now() + interval '15 minutes';
      update public.wishlist_bids
      set status = 'won_pending_payment',
          payment_due_at = v_due_at,
          updated_at = now()
      where id = v_bid_id;
      update public.wishlist_contests
      set status = 'expired',
          winning_bid_id = v_bid_id,
          winner_payment_due_at = v_due_at
      where id = v_contest_id;
    end if;
    v_bid_id := null;
  end loop;

  for v_defaulted_bid_id in
    select id from public.wishlist_bids
    where status = 'won_pending_payment'
      and payment_due_at <= now()
    for update skip locked
  loop
    update public.wishlist_bids
    set status = 'defaulted', updated_at = now()
    where id = v_defaulted_bid_id;

    select id into v_contest_id
    from public.wishlist_contests
    where winning_bid_id = v_defaulted_bid_id
    for update;

    if v_contest_id is null then
      continue;
    end if;

    select id into v_bid_id
    from public.wishlist_bids
    where contest_id = v_contest_id and status = 'active'
    order by amount_ngn desc, created_at asc
    limit 1
    for update;

    if v_bid_id is null then
      update public.wishlist_contests
      set status = 'closed',
          winning_bid_id = null,
          winner_payment_due_at = null
      where id = v_contest_id;
    else
      v_due_at := now() + interval '15 minutes';
      update public.wishlist_bids
      set status = 'won_pending_payment',
          payment_due_at = v_due_at,
          payment_order_reference = null,
          updated_at = now()
      where id = v_bid_id;
      update public.wishlist_contests
      set winning_bid_id = v_bid_id,
          winner_payment_due_at = v_due_at,
          current_highest_bid_ngn = (
            select amount_ngn from public.wishlist_bids where id = v_bid_id
          )
      where id = v_contest_id;
    end if;
    v_bid_id := null;
    v_contest_id := null;
  end loop;
end;
$$;

create or replace function public.get_wishlist_bid_lot(
  p_wishlist_id uuid,
  p_product_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_contest public.wishlist_contests%rowtype;
  v_bid public.wishlist_bids%rowtype;
begin
  perform public.process_wishlist_bid_lots();

  select * into v_contest
  from public.wishlist_contests
  where product_id = p_product_id
  order by started_at desc
  limit 1;

  if not found then
    return null;
  end if;

  select * into v_bid
  from public.wishlist_bids
  where contest_id = v_contest.id and wishlist_id = p_wishlist_id;

  return jsonb_build_object(
    'id', v_contest.id,
    'product_id', v_contest.product_id,
    'started_at', v_contest.started_at,
    'ends_at', v_contest.ends_at,
    'status', v_contest.status,
    'starting_price_ngn', v_contest.starting_price_ngn,
    'min_increment_ngn', v_contest.min_increment_ngn,
    'current_highest_bid_ngn', v_contest.current_highest_bid_ngn,
    'winner_payment_due_at', v_contest.winner_payment_due_at,
    'started_by_self', v_contest.started_by = p_wishlist_id,
    'checkout_allowed', (
      v_contest.status = 'expired'
      and v_contest.winning_bid_id is null
      and v_contest.started_by = p_wishlist_id
    ),
    'own_bid_id', v_bid.id,
    'own_bid_amount_ngn', v_bid.amount_ngn,
    'own_bid_status', v_bid.status,
    'own_payment_due_at', v_bid.payment_due_at
  );
end;
$$;

create or replace function public.authorize_wishlist_checkout(
  p_wishlist_id uuid,
  p_product_id uuid,
  p_bid_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_contest public.wishlist_contests%rowtype;
  v_bid public.wishlist_bids%rowtype;
begin
  perform public.process_wishlist_bid_lots();
  select * into v_product from public.products where id = p_product_id;
  if not found then
    return jsonb_build_object('allowed', false, 'reason', 'missing');
  end if;
  if lower(trim(coalesce(v_product.status, ''))) = 'sold'
    or coalesce(v_product.is_sold, false)
    or coalesce(v_product.stock_count, 1) <= 0 then
    return jsonb_build_object('allowed', false, 'reason', 'sold');
  end if;

  select * into v_contest
  from public.wishlist_contests
  where product_id = p_product_id
  order by started_at desc
  limit 1;
  if not found then
    return jsonb_build_object(
      'allowed', true, 'price_ngn', v_product.price_naira::bigint,
      'mode', 'instant'
    );
  end if;
  if v_contest.status = 'active' then
    return jsonb_build_object('allowed', false, 'reason', 'bidding_open');
  end if;
  if v_contest.winning_bid_id is null then
    if v_contest.status = 'expired'
      and v_contest.started_by = p_wishlist_id then
      return jsonb_build_object(
        'allowed', true, 'price_ngn', v_product.price_naira::bigint,
        'mode', 'contest_starter'
      );
    end if;
    return jsonb_build_object('allowed', false, 'reason', 'contest_closed');
  end if;

  if p_bid_id is null then
    return jsonb_build_object('allowed', false, 'reason', 'bid_payment_required');
  end if;
  select * into v_bid
  from public.wishlist_bids
  where id = p_bid_id and contest_id = v_contest.id
    and wishlist_id = p_wishlist_id
    and status = 'won_pending_payment'
    and payment_due_at > now()
    and id = v_contest.winning_bid_id;
  if not found then
    return jsonb_build_object('allowed', false, 'reason', 'bid_not_winner');
  end if;

  return jsonb_build_object(
    'allowed', true,
    'price_ngn', v_bid.amount_ngn,
    'mode', 'winning_bid',
    'bid_id', v_bid.id
  );
end;
$$;

create or replace function public.reserve_wishlist_bid_payment(
  p_bid_id uuid,
  p_wishlist_id uuid,
  p_order_reference text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.wishlist_bids b
  set payment_order_reference = p_order_reference,
      updated_at = now()
  from public.wishlist_contests c
  where b.id = p_bid_id
    and b.wishlist_id = p_wishlist_id
    and b.status = 'won_pending_payment'
    and b.payment_due_at > now()
    and c.id = b.contest_id
    and c.winning_bid_id = b.id;
  return found;
end;
$$;

create or replace function public.settle_wishlist_bid_payment(
  p_bid_id uuid,
  p_order_reference text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bid public.wishlist_bids%rowtype;
  v_contest public.wishlist_contests%rowtype;
  v_order public.orders%rowtype;
begin
  select * into v_order
  from public.orders
  where order_reference = p_order_reference
  for update;
  if not found or v_order.wishlist_bid_id is distinct from p_bid_id then
    return jsonb_build_object('confirmed', false);
  end if;

  select * into v_bid from public.wishlist_bids
  where id = p_bid_id
  for update;
  if not found or v_bid.status <> 'won_pending_payment'
    or v_bid.payment_due_at <= now()
    or v_bid.payment_order_reference is distinct from p_order_reference
    or v_bid.amount_ngn <> v_order.amount_ngn then
    return jsonb_build_object('confirmed', false);
  end if;

  select * into v_contest
  from public.wishlist_contests
  where id = v_bid.contest_id and winning_bid_id = v_bid.id
  for update;
  if not found then
    return jsonb_build_object('confirmed', false);
  end if;

  update public.wishlist_bids
  set status = 'paid', updated_at = now()
  where id = v_bid.id;
  update public.wishlist_contests
  set status = 'closed', winner_payment_due_at = null
  where id = v_contest.id;
  update public.products
  set status = 'Sold',
      is_sold = true,
      stock_count = 0,
      reserved_until = null
  where id = v_contest.product_id;
  update public.orders
  set status = 'paid', paid_at = now(), reserved_until = null
  where order_reference = p_order_reference;

  return jsonb_build_object('confirmed', true);
end;
$$;

revoke all on function public.place_wishlist_bid(uuid, uuid, bigint)
  from public, anon, authenticated;
revoke all on function public.process_wishlist_bid_lots()
  from public, anon, authenticated;
revoke all on function public.get_wishlist_bid_lot(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.authorize_wishlist_checkout(uuid, uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.reserve_wishlist_bid_payment(uuid, uuid, text)
  from public, anon, authenticated;
revoke all on function public.settle_wishlist_bid_payment(uuid, text)
  from public, anon, authenticated;
grant execute on function public.place_wishlist_bid(uuid, uuid, bigint)
  to service_role;
grant execute on function public.process_wishlist_bid_lots()
  to service_role;
grant execute on function public.get_wishlist_bid_lot(uuid, uuid)
  to service_role;
grant execute on function public.authorize_wishlist_checkout(uuid, uuid, uuid)
  to service_role;
grant execute on function public.reserve_wishlist_bid_payment(uuid, uuid, text)
  to service_role;
grant execute on function public.settle_wishlist_bid_payment(uuid, text)
  to service_role;
grant execute on function public.start_wishlist_contest(uuid, uuid)
  to service_role;

create extension if not exists pg_cron;
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'process-wishlist-bid-lots';
    perform cron.schedule(
      'process-wishlist-bid-lots',
      '* * * * *',
      'select public.process_wishlist_bid_lots()'
    );
  end if;
end;
$$;
