create or replace function public.is_chat_member(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.conversations c
    where c.id = target_conversation_id
      and (c.user_one = auth.uid() or c.user_two = auth.uid())
  );
$$;

create or replace function public.is_chat_member_path(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  conversation_folder text := split_part(object_name, '/', 1);
  conversation_key uuid;
begin
  if conversation_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  conversation_key := conversation_folder::uuid;
  return public.is_chat_member(conversation_key);
end;
$$;

create or replace function public.can_send_chat_message(target_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_chat_member(target_conversation_id)
    and not exists (
      select 1
      from public.conversations c
      join public.blocks b
        on (b.blocker_id = c.user_one and b.blocked_id = c.user_two)
        or (b.blocker_id = c.user_two and b.blocked_id = c.user_one)
      where c.id = target_conversation_id
    );
$$;

revoke all on function public.is_chat_member(uuid) from public, anon;
revoke all on function public.is_chat_member_path(text) from public, anon;
revoke all on function public.can_send_chat_message(uuid) from public, anon;
grant execute on function public.is_chat_member(uuid) to authenticated;
grant execute on function public.is_chat_member_path(text) to authenticated;
grant execute on function public.can_send_chat_message(uuid) to authenticated;

drop policy if exists "Members can view conversations" on public.conversations;
create policy "Members can view conversations"
  on public.conversations for select to authenticated
  using (public.is_chat_member(id));

drop policy if exists "Members can view messages" on public.messages;
create policy "Members can view messages"
  on public.messages for select to authenticated
  using (public.is_chat_member(conversation_id));

drop policy if exists "Members can send messages as themselves" on public.messages;
create policy "Members can send messages as themselves"
  on public.messages for insert to authenticated with check (
    sender_id = auth.uid()
    and deleted_at is null
    and public.can_send_chat_message(conversation_id)
  );

drop policy if exists "Authors can edit their recent messages" on public.messages;
create policy "Authors can edit their recent messages"
  on public.messages for update to authenticated
  using (
    sender_id = auth.uid()
    and created_at > now() - interval '15 minutes'
    and public.is_chat_member(conversation_id)
  )
  with check (
    sender_id = auth.uid()
    and created_at > now() - interval '15 minutes'
    and public.is_chat_member(conversation_id)
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tchat-attachments',
  'tchat-attachments',
  false,
  26214400,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'video/mp4', 'video/quicktime',
    'audio/webm', 'audio/mpeg', 'audio/mp4',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/zip', 'application/x-zip-compressed'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Conversation members can read attachments" on storage.objects;
create policy "Conversation members can read attachments"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'tchat-attachments'
    and public.is_chat_member_path(name)
  );

drop policy if exists "Members can upload own conversation attachments" on storage.objects;
create policy "Members can upload own conversation attachments"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'tchat-attachments'
    and owner_id = auth.uid()::text
    and split_part(name, '/', 2) = auth.uid()::text
    and public.is_chat_member_path(name)
  );

drop policy if exists "Owners can delete own conversation attachments" on storage.objects;
create policy "Owners can delete own conversation attachments"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'tchat-attachments'
    and owner_id = auth.uid()::text
    and public.is_chat_member_path(name)
  );
