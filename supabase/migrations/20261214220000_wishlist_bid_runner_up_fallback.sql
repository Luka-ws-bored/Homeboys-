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
    where contest_id = v_contest_id
      and status in ('active', 'outbid')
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
