-- Studio carousel videos table & homeboys-media video MIME/size support
-- Run in Supabase SQL Editor (Project: mehqynzxxuwtdfviybgs). Safe to re-run.

-- 1. Extend existing "homeboys-media" storage bucket to permit studio videos alongside images
do $$
begin
  if exists (
    select 1 from storage.buckets where id = 'homeboys-media'
  ) then
    update storage.buckets
      set public = true,
          file_size_limit = greatest(coalesce(file_size_limit, 0), 52428800),
          allowed_mime_types = case
            when allowed_mime_types is null then null
            else (
              select array_agg(distinct mime)
              from unnest(
                allowed_mime_types || array[
                  'video/mp4',
                  'video/webm',
                  'video/quicktime',
                  'video/x-m4v',
                  'video/mpeg',
                  'video/ogg',
                  'application/mp4'
                ]::text[]
              ) as mime
            )
          end
      where id = 'homeboys-media';
  else
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'homeboys-media',
      'homeboys-media',
      true,
      52428800,
      array[
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp',
        'image/avif',
        'image/gif',
        'image/svg+xml',
        'video/mp4',
        'video/webm',
        'video/quicktime',
        'video/x-m4v',
        'video/mpeg',
        'video/ogg',
        'application/mp4'
      ]
    );
  end if;
end
$$;

-- Ensure public reads & authenticated admin uploads/updates/deletes in homeboys-media
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Public read homeboys-media'
  ) then
    create policy "Public read homeboys-media"
      on storage.objects
      for select
      to public
      using (bucket_id = 'homeboys-media');
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Authenticated upload homeboys-media'
  ) then
    create policy "Authenticated upload homeboys-media"
      on storage.objects
      for insert
      to authenticated
      with check (bucket_id = 'homeboys-media');
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Authenticated update homeboys-media'
  ) then
    create policy "Authenticated update homeboys-media"
      on storage.objects
      for update
      to authenticated
      using (bucket_id = 'homeboys-media')
      with check (bucket_id = 'homeboys-media');
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Authenticated delete homeboys-media'
  ) then
    create policy "Authenticated delete homeboys-media"
      on storage.objects
      for delete
      to authenticated
      using (bucket_id = 'homeboys-media');
  end if;
end
$$;

-- 2. Dedicated studio_videos table (kept separate from products / cart / Paystack / bidding)
create table if not exists public.studio_videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  caption text,
  video_url text not null,
  sort_order integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists studio_videos_order_idx
  on public.studio_videos(sort_order asc, created_at asc);

alter table public.studio_videos enable row level security;

drop policy if exists "Public read active studio videos" on public.studio_videos;
drop policy if exists "Public read studio videos" on public.studio_videos;
create policy "Public read studio videos"
  on public.studio_videos
  for select
  to anon
  using (true);

drop policy if exists "Authenticated manage studio videos" on public.studio_videos;
create policy "Authenticated manage studio videos"
  on public.studio_videos
  for all
  to authenticated
  using (true)
  with check (true);

grant select on public.studio_videos to anon;
grant all on public.studio_videos to authenticated, service_role;

-- 3. Seed initial looping studio reel if the table is currently empty
insert into public.studio_videos (title, caption, video_url, sort_order, is_active)
select
  'Lagos Studio Reel 01',
  'One-of-one archive in motion.',
  '/assets/aistudio/1f36d9da-fec2-473d-924d-8d28b1fd9715_13dda9b1.mp4',
  1,
  true
where not exists (
  select 1 from public.studio_videos
);

-- 4. Refresh PostgREST schema cache so studio_videos is recognized immediately
notify pgrst, 'reload schema';
