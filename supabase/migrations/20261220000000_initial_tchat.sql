create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  display_name text not null check (char_length(display_name) between 1 and 60),
  about text not null default '' check (char_length(about) <= 140),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,24}$')
);

create unique index profiles_username_lower_idx on public.profiles (lower(username));

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint blocks_no_self_block check (blocker_id <> blocked_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_one uuid not null references public.profiles (id) on delete cascade,
  user_two uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_distinct_members check (user_one < user_two),
  unique (user_one, user_two)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  status text not null default 'sent' check (status in ('sent', 'delivered', 'read')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index messages_conversation_created_idx
  on public.messages (conversation_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.blocks enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;

create policy "Authenticated users can discover profiles"
  on public.profiles for select to authenticated using (true);
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users can view their own blocks"
  on public.blocks for select to authenticated using (auth.uid() = blocker_id);
create policy "Users can block other accounts"
  on public.blocks for insert to authenticated with check (auth.uid() = blocker_id);
create policy "Users can remove their own blocks"
  on public.blocks for delete to authenticated using (auth.uid() = blocker_id);

create policy "Members can view conversations"
  on public.conversations for select to authenticated
  using (auth.uid() = user_one or auth.uid() = user_two);

create policy "Members can view messages"
  on public.messages for select to authenticated using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id and (c.user_one = auth.uid() or c.user_two = auth.uid())
    )
  );
create policy "Members can send messages as themselves"
  on public.messages for insert to authenticated with check (
    sender_id = auth.uid()
    and deleted_at is null
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and (c.user_one = auth.uid() or c.user_two = auth.uid())
    )
  );
create policy "Authors can edit their recent messages"
  on public.messages for update to authenticated
  using (
    sender_id = auth.uid()
    and created_at > now() - interval '15 minutes'
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and (c.user_one = auth.uid() or c.user_two = auth.uid())
    )
  )
  with check (
    sender_id = auth.uid()
    and created_at > now() - interval '15 minutes'
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id and (c.user_one = auth.uid() or c.user_two = auth.uid())
    )
  );

create or replace function public.guard_message_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.sender_id <> auth.uid()
     or old.created_at <= now() - interval '15 minutes'
     or new.id <> old.id
     or new.conversation_id <> old.conversation_id
     or new.sender_id <> old.sender_id
     or new.status <> old.status
     or new.created_at <> old.created_at
     or new.deleted_at is distinct from old.deleted_at then
    raise exception 'Only the message body can be edited within 15 minutes.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger messages_guard_edit
  before update on public.messages
  for each row execute function public.guard_message_edit();

create or replace function public.start_direct_conversation(target_username text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  requester uuid := auth.uid();
  target uuid;
  first_user uuid;
  second_user uuid;
  result_id uuid;
begin
  if requester is null then
    raise exception 'Authentication required.';
  end if;

  select p.id into target
  from public.profiles p
  where lower(p.username) = lower(trim(both '@' from target_username));

  if target is null or target = requester then
    raise exception 'User not found.';
  end if;

  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = requester and b.blocked_id = target)
       or (b.blocker_id = target and b.blocked_id = requester)
  ) then
    raise exception 'This conversation is unavailable.';
  end if;

  first_user := least(requester, target);
  second_user := greatest(requester, target);

  insert into public.conversations (user_one, user_two)
  values (first_user, second_user)
  on conflict (user_one, user_two) do nothing;

  select c.id into result_id
  from public.conversations c
  where c.user_one = first_user and c.user_two = second_user;

  return result_id;
end;
$$;

revoke all on function public.start_direct_conversation(text) from public;
grant execute on function public.start_direct_conversation(text) to authenticated;

create or replace function public.touch_conversation_after_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set updated_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation_after_message();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'messages'
     ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;
