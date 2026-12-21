import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowLeft, ArrowRight, Check, LogOut, MessageCircle, Plus, Search, Send, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import type { User } from '@supabase/supabase-js';
import { AppearanceControls } from '../../components/AppearanceControls';
import { supabase } from '../../lib/supabase';

const ConversationSchema = z.object({
  id: z.string().uuid(),
  user_one: z.string().uuid(),
  user_two: z.string().uuid(),
  updated_at: z.string(),
});
const ProfileSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  avatar_url: z.string().nullable().optional(),
});
const MessageSchema = z.object({
  id: z.string(),
  conversation_id: z.string().uuid(),
  sender_id: z.string().uuid(),
  body: z.string(),
  created_at: z.string(),
  status: z.string().default('sent'),
});
const EMPTY_CHATS: ChatRow[] = [];

type Conversation = z.infer<typeof ConversationSchema>;
type Profile = z.infer<typeof ProfileSchema>;
type ChatMessage = z.infer<typeof MessageSchema> & { delivery?: 'sending' };
type ChatRow = { conversation: Conversation; contact: Profile | null };

async function loadChats(userId: string): Promise<ChatRow[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: rawChats, error } = await supabase
    .from('conversations')
    .select('id,user_one,user_two,updated_at')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  const conversations = z.array(ConversationSchema).parse(rawChats);
  if (conversations.length === 0) return [];
  const contactIds = conversations.map((item) => item.user_one === userId ? item.user_two : item.user_one);
  const { data: rawProfiles, error: profileError } = await supabase
    .from('profiles')
    .select('id,username,display_name,avatar_url')
    .in('id', contactIds);
  if (profileError) throw profileError;
  const profiles = z.array(ProfileSchema).parse(rawProfiles);
  const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
  return conversations.map((conversation, index) => ({
    conversation,
    contact: profileById.get(contactIds[index]) ?? null,
  }));
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();
}

function Avatar({ name, image, small = false }: { name: string; image?: string | null; small?: boolean }) {
  return (
    <span className={`avatar ${small ? 'avatar-small' : ''}`} aria-hidden="true">
      {image ? <img src={image} alt="" /> : initials(name)}
    </span>
  );
}

export function ChatWorkspace({
  user,
  profile,
  onSignOut,
}: {
  user: User;
  profile: Profile;
  onSignOut: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [username, setUsername] = useState('');
  const [newChatError, setNewChatError] = useState('');
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const messageEnd = useRef<HTMLDivElement>(null);

  const chatQuery = useQuery({
    queryKey: ['conversations', user.id],
    queryFn: () => loadChats(user.id),
  });
  const chats = chatQuery.data ?? EMPTY_CHATS;
  const activeChat = chats.find((row) => row.conversation.id === activeId) ?? null;
  const messagesQuery = useQuery({
    queryKey: ['messages', activeId],
    enabled: Boolean(activeId),
    queryFn: async (): Promise<ChatMessage[]> => {
      if (!supabase || !activeId) throw new Error('Chat is unavailable.');
      const { data, error } = await supabase.from('messages')
        .select('id,conversation_id,sender_id,body,created_at,status')
        .eq('conversation_id', activeId)
        .is('deleted_at', null)
        .order('created_at', { ascending: true })
        .limit(100);
      if (error) throw error;
      return z.array(MessageSchema).parse(data);
    },
  });

  useEffect(() => {
    if (!supabase || !activeId) return;
    const channel = supabase.channel(`conversation-${activeId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${activeId}`,
      }, () => {
        void queryClient.invalidateQueries({ queryKey: ['messages', activeId] });
        void queryClient.invalidateQueries({ queryKey: ['conversations', user.id] });
      })
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error(`Realtime subscription ${status.toLowerCase()} for conversation ${activeId}`);
        }
      });
    return () => { void supabase?.removeChannel(channel); };
  }, [activeId, queryClient, user.id]);

  useEffect(() => {
    messageEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messagesQuery.data?.length, activeId]);

  const visibleChats = useMemo(() => chats.filter(({ contact }) => {
    const term = search.trim().toLowerCase();
    return !term || contact?.display_name.toLowerCase().includes(term) || contact?.username.toLowerCase().includes(term);
  }), [chats, search]);

  const startChat = useMutation({
    mutationFn: async (targetUsername: string) => {
      if (!supabase) throw new Error(t('genericError'));
      const { data, error } = await supabase.rpc('start_direct_conversation', {
        target_username: targetUsername.trim().replace(/^@/, '').toLowerCase(),
      });
      if (error) throw error;
      return z.string().uuid().parse(data);
    },
    onSuccess: async (conversationId) => {
      setActiveId(conversationId);
      setMobileChatOpen(true);
      setShowNewChat(false);
      setUsername('');
      setNewChatError('');
      await queryClient.invalidateQueries({ queryKey: ['conversations', user.id] });
    },
    onError: (cause) => setNewChatError(
      cause.message.includes('not found') ? t('userNotFound') : cause.message || t('genericError'),
    ),
  });

  const sendMessage = useMutation({
    mutationFn: async (body: string) => {
      if (!supabase || !activeId) throw new Error(t('genericError'));
      const { data, error } = await supabase.from('messages')
        .insert({ conversation_id: activeId, sender_id: user.id, body })
        .select('id,conversation_id,sender_id,body,created_at,status')
        .single();
      if (error) throw error;
      return MessageSchema.parse(data);
    },
    onMutate: async (body) => {
      setSendError('');
      await queryClient.cancelQueries({ queryKey: ['messages', activeId] });
      const previous = queryClient.getQueryData<ChatMessage[]>(['messages', activeId]) ?? [];
      const pending: ChatMessage = {
        id: `pending-${crypto.randomUUID()}`,
        conversation_id: activeId!,
        sender_id: user.id,
        body,
        created_at: new Date().toISOString(),
        status: 'sending',
        delivery: 'sending',
      };
      queryClient.setQueryData<ChatMessage[]>(['messages', activeId], [...previous, pending]);
      return { previous, pendingId: pending.id };
    },
    onError: (cause, _body, context) => {
      if (context) queryClient.setQueryData(['messages', activeId], context.previous);
      setSendError(cause.message || t('messageFailed'));
    },
    onSuccess: (message, _body, context) => {
      const current = queryClient.getQueryData<ChatMessage[]>(['messages', activeId]) ?? [];
      queryClient.setQueryData(
        ['messages', activeId],
        current.filter((item) => item.id !== context?.pendingId).concat(message),
      );
      setDraft('');
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['conversations', user.id] });
    },
  });

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !activeId || sendMessage.isPending) return;
    sendMessage.mutate(body);
  }

  function submitNewChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = username.trim().replace(/^@/, '');
    if (!name) {
      setNewChatError(t('enterUsername'));
      return;
    }
    startChat.mutate(name);
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await onSignOut();
    } catch (cause) {
      setSendError(cause instanceof Error ? cause.message : t('genericError'));
      setSigningOut(false);
    }
  }

  const currentMessages = messagesQuery.data ?? [];

  return (
    <main className="workspace">
      <aside className={`chat-sidebar ${mobileChatOpen ? 'mobile-hidden' : ''}`}>
        <div className="sidebar-header">
          <a className="brand-lockup" href="#/" aria-label="Tchat home">
            <img src={`${import.meta.env.BASE_URL}tchat-mark.svg`} alt="" /><span>Tchat</span>
          </a>
          <div className="flex items-center gap-1">
            <button type="button" className="icon-button new-chat-button" aria-label={t('newChat')}
              onClick={() => { setShowNewChat((shown) => !shown); setNewChatError(''); }}>
              {showNewChat ? <X size={18} /> : <Plus size={19} />}
            </button>
            <AppearanceControls />
          </div>
        </div>

        <div className="profile-strip">
          <Avatar name={profile.display_name} image={profile.avatar_url} small />
          <div className="profile-strip-copy">
            <strong>{profile.display_name}</strong>
            <span>@{profile.username}</span>
          </div>
          <button type="button" className="icon-button signout-button" onClick={() => void handleSignOut()}
            aria-label={t('signOut')} title={t('signOut')} disabled={signingOut}>
            <LogOut size={17} />
          </button>
        </div>

        {showNewChat && (
          <form className="new-chat-form" onSubmit={submitNewChat}>
            <label htmlFor="find-username">{t('searchUsername')}</label>
            <div className="new-chat-input">
              <span>@</span>
              <input id="find-username" autoComplete="off" autoFocus maxLength={24}
                onChange={(event) => setUsername(event.target.value)} value={username} />
              <button type="submit" aria-label={t('startChat')} disabled={startChat.isPending}>
                <ArrowRight size={17} />
              </button>
            </div>
            {newChatError && <p className="inline-error" role="alert">{newChatError}</p>}
          </form>
        )}

        <div className="chat-list-heading">
          <div><p className="section-kicker">YOUR SPACE</p><h1>{t('chats')}</h1></div>
          <span className="chat-count">{chats.length}</span>
        </div>
        <label className="search-box">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">{t('searchChats')}</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('searchChats')} />
          {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}><X size={14} /></button>}
        </label>

        <div className="chat-list" aria-label={t('chats')}>
          {chatQuery.isLoading ? (
            <div className="skeleton-list" aria-label="Loading chats"><i /><i /><i /></div>
          ) : chatQuery.isError ? (
            <div className="empty-sidebar" role="alert">
              <p>{t('genericError')}</p>
              <button type="button" onClick={() => void chatQuery.refetch()}>Try again</button>
            </div>
          ) : visibleChats.length ? visibleChats.map(({ conversation, contact }) => {
            const title = contact?.display_name ?? 'Tchat user';
            return (
              <button key={conversation.id} type="button"
                className={`chat-list-item ${activeId === conversation.id ? 'chat-list-item-active' : ''}`}
                onClick={() => { setActiveId(conversation.id); setMobileChatOpen(true); }}>
                <Avatar name={title} image={contact?.avatar_url} />
                <span className="chat-list-copy">
                  <strong>{title}</strong>
                  <span>{contact ? `@${contact.username}` : ''}</span>
                </span>
                <span className="chat-list-time">{new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(conversation.updated_at))}</span>
              </button>
            );
          }) : (
            <div className="empty-sidebar">
              <span className="empty-chat-icon"><MessageCircle size={20} /></span>
              <p>{search ? t('noMatch') : t('noChats')}</p>
              {!search && <button type="button" onClick={() => setShowNewChat(true)}>{t('newChat')} <ArrowRight size={14} /></button>}
            </div>
          )}
        </div>
        <div className="sidebar-bottom"><span className="secure-dot" /> Conversations are private</div>
      </aside>

      <section className={`chat-panel ${mobileChatOpen ? 'mobile-visible' : ''}`} aria-label={t('chats')}>
        {activeChat ? (
          <>
            <header className="conversation-header">
              <button className="icon-button mobile-back" type="button" aria-label="Back to chats"
                onClick={() => setMobileChatOpen(false)}><ArrowLeft size={19} /></button>
              <Avatar name={activeChat.contact?.display_name ?? 'Tchat user'} image={activeChat.contact?.avatar_url} small />
              <div className="conversation-person">
                <h2>{activeChat.contact?.display_name ?? 'Tchat user'}</h2>
                <span><i className="online-indicator" /> {t('online')}</span>
              </div>
            </header>
            <div className="message-area">
              <div className="date-divider"><span>{t('today')}</span></div>
              {messagesQuery.isLoading ? (
                <div className="message-skeleton" aria-label="Loading messages"><i /><i /><i /></div>
              ) : messagesQuery.isError ? (
                <div className="message-load-error" role="alert">
                  <p>{t('genericError')}</p>
                  <button type="button" onClick={() => void messagesQuery.refetch()}>Try again</button>
                </div>
              ) : currentMessages.length === 0 ? (
                <div className="first-message">
                  <span><MessageCircle size={20} /></span>
                  <p>This is the beginning of your conversation.</p>
                  <small>Say hello to {activeChat.contact?.display_name ?? 'your new contact'}.</small>
                </div>
              ) : currentMessages.map((message, index) => {
                const own = message.sender_id === user.id;
                const priorMessage = currentMessages[index - 1];
                const grouped = priorMessage?.sender_id === message.sender_id;
                return (
                  <div key={message.id} className={`message-row ${own ? 'message-own' : ''} ${grouped ? 'message-grouped' : ''}`}>
                    {!own && !grouped && <Avatar name={activeChat.contact?.display_name ?? 'Tchat user'} image={activeChat.contact?.avatar_url} small />}
                    <div className="message-bubble">
                      <p>{message.body}</p>
                      <span className="message-meta">
                        {new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(message.created_at))}
                        {own && <Check size={13} className={message.delivery === 'sending' ? 'tick-pending' : ''} aria-label={message.delivery === 'sending' ? 'Sending' : 'Sent'} />}
                      </span>
                    </div>
                  </div>
                );
              })}
              <div ref={messageEnd} />
            </div>
            <form className="composer" onSubmit={submitMessage}>
              {sendError && <p className="composer-error" role="alert">{sendError}</p>}
              <div className="composer-input-wrap">
                <input aria-label={t('messagePlaceholder')} autoComplete="off" maxLength={4000}
                  onChange={(event) => setDraft(event.target.value)} placeholder={t('messagePlaceholder')}
                  value={draft} />
                <button className="send-button" type="submit" aria-label={t('sendMessage')}
                  disabled={!draft.trim() || sendMessage.isPending}>
                  {sendMessage.isPending ? <ArrowDown size={17} /> : <Send size={17} />}
                </button>
              </div>
              <span className="composer-note"><Check size={12} /> End-to-end encryption is not enabled</span>
            </form>
          </>
        ) : (
          <div className="welcome-panel">
            <div className="welcome-decoration"><div /><span><MessageCircle size={32} /></span></div>
            <p className="section-kicker">A LITTLE CLOSER</p>
            <h2>{t('chooseChat')}</h2>
            <p>{t('chooseChatDescription')}</p>
            <button className="button-primary" type="button" onClick={() => { setShowNewChat(true); setMobileChatOpen(false); }}>
              <Plus size={17} /> {t('newChat')}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
