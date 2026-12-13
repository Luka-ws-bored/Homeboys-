create table if not exists public.wishlist_items (
  wishlist_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wishlist_id, product_id)
);

create table if not exists public.wishlist_alerts (
  wishlist_id uuid not null,
  product_id uuid not null,
  email text,
  instagram text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (wishlist_id, product_id),
  foreign key (wishlist_id, product_id)
    references public.wishlist_items(wishlist_id, product_id) on delete cascade,
  check (email is not null or instagram is not null)
);

create table if not exists public.wishlist_contests (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  started_by uuid not null,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'active'
    check (status in ('active', 'expired', 'closed'))
);

create unique index if not exists wishlist_contests_one_active_per_product
  on public.wishlist_contests(product_id)
  where status = 'active';

create table if not exists public.wishlist_notification_events (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  event_type text not null check (event_type in ('contest_started', 'sold')),
  contest_id uuid references public.wishlist_contests(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (
    (event_type = 'contest_started' and contest_id is not null)
    or (event_type = 'sold' and contest_id is null)
  )
);

create unique index if not exists wishlist_notification_events_contest
  on public.wishlist_notification_events(contest_id)
  where event_type = 'contest_started';

create unique index if not exists wishlist_notification_events_sold
  on public.wishlist_notification_events(product_id)
  where event_type = 'sold';

create table if not exists public.wishlist_notifications (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.wishlist_notification_events(id) on delete cascade,
  wishlist_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  event_type text not null check (event_type in ('contest_started', 'sold')),
  message text not null,
  email text,
  instagram text,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  unique (event_id, wishlist_id)
);

create index if not exists wishlist_notifications_inbox
  on public.wishlist_notifications(wishlist_id, created_at desc);

create or replace function public.register_wishlist_alert(
  p_wishlist_id uuid,
  p_product_id uuid,
  p_email text,
  p_instagram text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_email is null and p_instagram is null then
    raise exception 'An email or Instagram handle is required';
  end if;

  if not exists (
    select 1
    from public.wishlist_items
    where wishlist_id = p_wishlist_id
      and product_id = p_product_id
  ) then
    raise exception 'not wishlisted';
  end if;

  insert into public.wishlist_alerts (
    wishlist_id, product_id, email, instagram, updated_at
  )
  values (p_wishlist_id, p_product_id, p_email, p_instagram, now())
  on conflict (wishlist_id, product_id) do update
    set email = excluded.email,
        instagram = excluded.instagram,
        updated_at = now();

  return true;
end;
$$;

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
  v_product_status text;
  v_contest_id uuid;
  v_started_at timestamptz;
  v_expires_at timestamptz;
  v_event_id uuid;
  v_new_contest_id uuid;
begin
  select status
    into v_product_status
    from public.products
    where id = p_product_id
    for update;

  if not found then
    raise exception 'Product not found';
  end if;

  if lower(trim(coalesce(v_product_status, ''))) = 'sold' then
    raise exception 'Garment has already been sold';
  end if;

  if not exists (
    select 1
    from public.wishlist_items
    where wishlist_id = p_wishlist_id
      and product_id = p_product_id
  ) then
    raise exception 'not wishlisted';
  end if;

  update public.wishlist_contests
    set status = 'expired'
    where product_id = p_product_id
      and status = 'active'
      and expires_at <= now();

  select id, started_at, expires_at
    into v_contest_id, v_started_at, v_expires_at
    from public.wishlist_contests
    where product_id = p_product_id
      and status = 'active'
    for update;

  if not found then
    v_started_at := now();
    v_expires_at := v_started_at + interval '30 minutes';
    insert into public.wishlist_contests (
      product_id, started_by, started_at, expires_at, status
    )
    values (
      p_product_id, p_wishlist_id, v_started_at, v_expires_at, 'active'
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
      select
        v_event_id,
        wi.wishlist_id,
        p_product_id,
        'contest_started',
        'A garment on your wishlist is now being bid on.'
      from public.wishlist_items wi
      where wi.product_id = p_product_id
        and wi.wishlist_id <> p_wishlist_id
      on conflict (event_id, wishlist_id) do nothing;
    else
      select id, started_at, expires_at
        into v_contest_id, v_started_at, v_expires_at
        from public.wishlist_contests
        where product_id = p_product_id
          and status = 'active';
    end if;
  end if;

  return jsonb_build_object(
    'id', v_contest_id,
    'product_id', p_product_id,
    'started_at', v_started_at,
    'expires_at', v_expires_at,
    'window_minutes', 30,
    'already_active', v_new_contest_id is null
  );
end;
$$;

create or replace function public.notify_wishlisters_when_product_sold()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id uuid;
begin
  if lower(trim(coalesce(new.status, ''))) <> 'sold'
    or lower(trim(coalesce(old.status, ''))) = 'sold' then
    return new;
  end if;

  update public.wishlist_contests
    set status = 'closed'
    where product_id = new.id
      and status = 'active';

  insert into public.wishlist_notification_events (product_id, event_type)
  values (new.id, 'sold')
  on conflict (product_id) where event_type = 'sold' do nothing
  returning id into v_event_id;

  if v_event_id is null then
    return new;
  end if;

  insert into public.wishlist_notifications (
    event_id, wishlist_id, product_id, event_type, message, email, instagram
  )
  select
    v_event_id,
    wi.wishlist_id,
    new.id,
    'sold',
    'A garment on your wishlist has been marked sold.',
    wa.email,
    wa.instagram
  from public.wishlist_items wi
  left join public.wishlist_alerts wa
    on wa.wishlist_id = wi.wishlist_id
    and wa.product_id = wi.product_id
  where wi.product_id = new.id
  on conflict (event_id, wishlist_id) do nothing;

  return new;
end;
$$;

drop trigger if exists products_notify_wishlisters_sold on public.products;
create trigger products_notify_wishlisters_sold
  after update of status on public.products
  for each row
  execute function public.notify_wishlisters_when_product_sold();

alter table public.wishlist_items enable row level security;
alter table public.wishlist_alerts enable row level security;
alter table public.wishlist_contests enable row level security;
alter table public.wishlist_notification_events enable row level security;
alter table public.wishlist_notifications enable row level security;

revoke all on public.wishlist_items, public.wishlist_alerts,
  public.wishlist_contests, public.wishlist_notification_events,
  public.wishlist_notifications from anon, authenticated;
grant all on public.wishlist_items, public.wishlist_alerts,
  public.wishlist_contests, public.wishlist_notification_events,
  public.wishlist_notifications to service_role;

revoke all on function public.register_wishlist_alert(uuid, uuid, text, text)
  from public, anon, authenticated;
revoke all on function public.start_wishlist_contest(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.register_wishlist_alert(uuid, uuid, text, text)
  to service_role;
grant execute on function public.start_wishlist_contest(uuid, uuid)
  to service_role;
