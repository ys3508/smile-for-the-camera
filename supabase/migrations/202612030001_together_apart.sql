create extension if not exists pgcrypto;

create table if not exists public.together_apart_sessions (
  id uuid primary key,
  creator_token_hash text not null unique,
  guest_token_hash text not null unique,
  status text not null default 'waiting' check (status in ('waiting', 'complete')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  completed_at timestamptz,
  constraint together_apart_lifetime check (expires_at > created_at and expires_at <= created_at + interval '7 days 5 minutes')
);

alter table public.together_apart_sessions enable row level security;

-- Intentionally no client policies. Only the Edge Function's service-role client can read this table.
revoke all on public.together_apart_sessions from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('together-apart-private', 'together-apart-private', false, 8000000, array['application/json'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- The private bucket has no anon/authenticated object policy. Edge Function service-role access bypasses RLS.

create or replace function public.delete_expired_together_apart()
returns integer
language plpgsql
security definer
set search_path = public, storage
as $$
declare
  deleted_count integer;
begin
  delete from storage.objects
  where bucket_id = 'together-apart-private'
    and split_part(name, '/', 1)::uuid in (
      select id from public.together_apart_sessions where expires_at <= now()
    );
  delete from public.together_apart_sessions where expires_at <= now();
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.delete_expired_together_apart() from public, anon, authenticated;
