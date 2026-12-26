import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, MapPin, MessageSquare, Search, Send, Star, Trash2, UserRound, X } from 'lucide-react';

const mergeMessages = (current, incoming) => {
  const messages = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => messages.set(message.id, message));
  return [...messages.values()].sort((a, b) => (
    a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)
  ));
};

const formatMessageTime = (date) => new Date(date).toLocaleTimeString([], {
  hour: 'numeric',
  minute: '2-digit',
});

const formatSidebarTime = (dateValue) => {
  const date = new Date(dateValue);
  if (isSameDay(date, new Date())) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const isSameDay = (first, second) => {
  const firstDate = new Date(first);
  const secondDate = new Date(second);
  return firstDate.getFullYear() === secondDate.getFullYear()
    && firstDate.getMonth() === secondDate.getMonth()
    && firstDate.getDate() === secondDate.getDate();
};

const formatDateSeparator = (dateValue) => {
  const date = new Date(dateValue);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (isSameDay(date, today)) return 'Today';
  if (isSameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
};

const appointmentForConversation = (conversation) => (
  conversation.appointment_id
    ? {
      id: conversation.appointment_id,
      date: conversation.appointment_date,
      time: conversation.appointment_time,
    }
    : null
);

const contactLabel = (contact) => (
  contact.contact_role === 'Doctor'
    ? [contact.specialty, contact.office_room].filter(Boolean).join(' · ')
    : 'Patient'
);

const normalizeContactId = (id) => (id === null || id === undefined ? null : String(id).toLowerCase());

const isSameChatContact = (conversation, contact) => {
  if (conversation.contact_role && contact.contact_role
      && conversation.contact_role !== contact.contact_role) {
    return false;
  }
  return [
    [conversation.contact_user_id, contact.contact_user_id],
    [conversation.contact_id, contact.contact_id],
    [conversation.doctor_id, contact.doctor_id],
    [conversation.patient_id, contact.patient_id],
  ].some(([firstId, secondId]) => (
    normalizeContactId(firstId) !== null
    && normalizeContactId(firstId) === normalizeContactId(secondId)
  ));
};

const formatBirthDate = (value) => {
  if (!value) return { date: 'Not provided', age: null };

  const dateText = String(value);
  const dateParts = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateText);
  let date;
  if (dateParts) {
    const year = Number(dateParts[1]);
    const month = Number(dateParts[2]);
    const day = Number(dateParts[3]);
    date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
      return { date: 'Not provided', age: null };
    }
  } else {
    date = new Date(value);
    if (Number.isNaN(date.getTime())) return { date: 'Not provided', age: null };
  }

  const today = new Date();
  let age = today.getFullYear() - date.getFullYear();
  if (today.getMonth() < date.getMonth()
      || (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())) {
    age -= 1;
  }

  return {
    date: date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }),
    age: age >= 0 ? age : null,
  };
};

export default function ChatPanel({ currentUser, api, onReadConversation }) {
  const [activeConversation, setActiveConversation] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [retryMessage, setRetryMessage] = useState(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [openingAppointmentId, setOpeningAppointmentId] = useState(null);
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [error, setError] = useState(null);
  const messageListRef = useRef(null);
  const messagesRef = useRef(messages);
  const lastScrolledMessageId = useRef(null);
  const retryMessageRef = useRef(retryMessage);
  const needsMarkReadRef = useRef(false);
  messagesRef.current = messages;
  retryMessageRef.current = retryMessage;

  const refreshConversations = useCallback(async () => {
    try {
      const result = await api('/chat/conversations');
      setConversations(result);
      setError(null);
    } catch (requestError) {
      setError(`Conversations could not be loaded: ${requestError.message}`);
    } finally {
      setLoadingConversations(false);
    }
  }, [api]);

  useEffect(() => {
    refreshConversations();
    const timer = window.setInterval(refreshConversations, 3000);
    return () => window.clearInterval(timer);
  }, [refreshConversations]);

  useEffect(() => {
    const term = search.trim();
    if (!term) {
      setSearchResults([]);
      setLoadingSearch(false);
      return undefined;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setLoadingSearch(true);
      try {
        const result = await api(`/chat/contacts?search=${encodeURIComponent(term)}`);
        if (active) setSearchResults(result);
      } catch (requestError) {
        if (active) setError(`Contacts could not be searched: ${requestError.message}`);
      } finally {
        if (active) setLoadingSearch(false);
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [search, api]);

  useEffect(() => {
    if (!activeConversation) return undefined;

    let active = true;
    let timer;
    needsMarkReadRef.current = false;
    setLoadingMessages(true);

    const pollMessages = async (initial = false) => {
      const currentMessages = messagesRef.current;
      const latestMessage = currentMessages[currentMessages.length - 1];
      const cursor = !initial && latestMessage
        ? `?after_created_at=${encodeURIComponent(latestMessage.created_at)}&after_id=${latestMessage.id}`
        : '';

      try {
        const incoming = await api(`/chat/messages/${activeConversation.id}${cursor}`);
        if (!active) return;
        setMessages((current) => mergeMessages(current, incoming));
        setError(null);
        if (initial || incoming.some((message) => message.sender_id !== currentUser.id)) {
          needsMarkReadRef.current = true;
        }
        if (needsMarkReadRef.current) {
          try {
            await api(`/chat/conversations/${activeConversation.id}/read`, { method: 'POST' });
            if (activeConversation.appointment?.id) onReadConversation?.(activeConversation.appointment.id);
            needsMarkReadRef.current = false;
          } catch (readError) {
            if (active) setError(`Unread status could not be updated: ${readError.message}`);
          }
        }
        if (retryMessageRef.current && incoming.some((message) => (
          message.client_message_id === retryMessageRef.current.client_message_id
        ))) {
          sessionStorage.removeItem(`chat-pending:${activeConversation.id}`);
          setRetryMessage(null);
          setDraft('');
        }
        if (initial) setHasOlderMessages(incoming.length === 100);
      } catch (requestError) {
        if (active) setError(`Messages could not be loaded: ${requestError.message}`);
      } finally {
        if (active) {
          setLoadingMessages(false);
          timer = window.setTimeout(() => pollMessages(false), 1500);
        }
      }
    };

    pollMessages(true);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [activeConversation?.id, api, currentUser.id, onReadConversation]);

  useEffect(() => {
    lastScrolledMessageId.current = null;
  }, [activeConversation?.id]);

  useEffect(() => {
    const latestMessage = messages[messages.length - 1];
    if (latestMessage && latestMessage.id !== lastScrolledMessageId.current && messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      lastScrolledMessageId.current = latestMessage.id;
    }
  }, [messages]);

  const openExistingConversation = (conversation) => {
    const savedRetry = sessionStorage.getItem(`chat-pending:${conversation.id}`);
    setMessages([]);
    setRetryMessage(savedRetry ? JSON.parse(savedRetry) : null);
    setHasOlderMessages(false);
    setIsProfileOpen(false);
    setActiveConversation({
      ...conversation,
      appointment: appointmentForConversation(conversation),
      otherParticipant: conversation.contact_name,
      profile: conversation,
    });
  };

  const openChat = async (contact) => {
    const appointmentId = contact.appointment_id;
    setOpeningAppointmentId(appointmentId);
    setError(null);
    try {
      const currentConversations = await api('/chat/conversations');
      setConversations(currentConversations);
      const existingConversation = currentConversations.find((conversation) => (
        isSameChatContact(conversation, contact)
      ));
      if (existingConversation) {
        openExistingConversation(existingConversation);
        return;
      }

      const conversation = await api('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ appointment_id: appointmentId }),
      });
      const savedRetry = sessionStorage.getItem(`chat-pending:${conversation.id}`);
      setMessages([]);
      setRetryMessage(savedRetry ? JSON.parse(savedRetry) : null);
      setHasOlderMessages(false);
      setIsProfileOpen(false);
      setActiveConversation({
        ...conversation,
        ...contact,
        id: conversation.id,
        appointment: appointmentForConversation(contact),
        otherParticipant: contact.contact_name,
        profile: contact,
      });
    } catch (requestError) {
      setError(`Chat could not be opened: ${requestError.message}`);
    } finally {
      setOpeningAppointmentId(null);
    }
  };

  const loadOlderMessages = async () => {
    const oldestMessage = messages[0];
    if (!oldestMessage || loadingOlder || !activeConversation) return;
    const previousScrollHeight = messageListRef.current?.scrollHeight || 0;
    setLoadingOlder(true);
    try {
      const older = await api(
        `/chat/messages/${activeConversation.id}?before_created_at=${encodeURIComponent(oldestMessage.created_at)}&before_id=${oldestMessage.id}`
      );
      setMessages((current) => mergeMessages(older, current));
      setHasOlderMessages(older.length === 100);
      requestAnimationFrame(() => {
        if (messageListRef.current) {
          messageListRef.current.scrollTop = messageListRef.current.scrollHeight - previousScrollHeight;
        }
      });
    } catch (requestError) {
      setError(`Earlier messages could not be loaded: ${requestError.message}`);
    } finally {
      setLoadingOlder(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    if (!activeConversation || sending || (!retryMessage && !draft.trim())) return;

    const message = retryMessage || {
      client_message_id: crypto.randomUUID(),
      text: draft.trim(),
    };
    setRetryMessage(message);
    sessionStorage.setItem(`chat-pending:${activeConversation.id}`, JSON.stringify(message));
    setSending(true);
    setError(null);
    try {
      const saved = await api('/chat/messages', {
        method: 'POST',
        body: JSON.stringify({
          conversation_id: activeConversation.id,
          ...message,
        }),
      });
      setMessages((current) => mergeMessages(current, [saved]));
      setDraft('');
      setRetryMessage(null);
      sessionStorage.removeItem(`chat-pending:${activeConversation.id}`);
      refreshConversations();
    } catch (requestError) {
      setError(`Message was not confirmed. Retry safely: ${requestError.message}`);
    } finally {
      setSending(false);
    }
  };

  const deleteMessage = async (message) => {
    if (!window.confirm('Delete this message? It will be replaced with a deleted-message notice.')) return;
    setDeletingMessageId(message.id);
    try {
      const deleted = await api(`/chat/messages/${message.id}`, { method: 'DELETE' });
      setMessages((current) => current.map((item) => (
        item.id === message.id ? { ...item, ...deleted } : item
      )));
      refreshConversations();
    } catch (requestError) {
      setError(`Message could not be deleted: ${requestError.message}`);
    } finally {
      setDeletingMessageId(null);
    }
  };

  const matchingConversations = conversations.filter((conversation) => (
    !search.trim()
    || `${conversation.contact_name} ${conversation.specialty || ''}`.toLowerCase().includes(search.trim().toLowerCase())
  ));
  const newContactResults = searchResults.filter((contact) => (
    !conversations.some((conversation) => isSameChatContact(conversation, contact))
  ));
  const activeProfile = activeConversation?.profile || activeConversation;
  const activeBirthDate = formatBirthDate(activeProfile?.birth_date);
  const activeConversationRow = conversations.find((conversation) => conversation.id === activeConversation?.id);
  const peerLastRead = activeConversationRow?.peer_last_read_at || activeConversation?.peer_last_read_at;

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
      <div className="border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Messages</h2>
            <p className="text-xs text-slate-500">Private conversations with your care team</p>
          </div>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 md:grid-cols-[290px_minmax(0,1fr)]">
        <aside className={`${activeConversation ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-b border-slate-200 md:border-b-0 md:border-r`}>
          <div className="border-b border-slate-100 p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Conversations</h3>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or specialty"
                aria-label="Search chat contacts"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {matchingConversations.length > 0 && (
              <div>
                {search.trim() && <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">Existing chats</p>}
                {matchingConversations.map((conversation) => {
                  const selected = activeConversation?.id === conversation.id;
                  const unread = Number(conversation.unread_count || 0);
                  return (
                    <button
                      key={conversation.id}
                      type="button"
                      disabled={sending || openingAppointmentId !== null}
                      onClick={() => openExistingConversation(conversation)}
                      className={`w-full border-b border-slate-100 px-4 py-3 text-left transition-colors hover:bg-emerald-50/60 disabled:opacity-60 ${selected ? 'bg-emerald-50' : ''}`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800">
                          {conversation.contact_name?.trim().charAt(0).toUpperCase() || <UserRound className="h-4 w-4" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-slate-800">{conversation.contact_name}</span>
                            <span className="shrink-0 text-[10px] text-slate-400">{formatSidebarTime(conversation.last_message_created_at)}</span>
                          </span>
                          <span className="mt-1 flex items-center justify-between gap-2">
                            <span className="truncate text-xs text-slate-500">{conversation.last_message_text}</span>
                            {unread > 0 && (
                              <span aria-label={`${unread} unread messages`} className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                {unread}
                              </span>
                            )}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {search.trim() && (
              <div>
                <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">Start a conversation</p>
                {loadingConversations && <p className="px-4 py-3 text-sm text-slate-500">Checking existing chats…</p>}
                {!loadingConversations && loadingSearch && <p className="px-4 py-3 text-sm text-slate-500">Searching contacts…</p>}
                {!loadingConversations && !loadingSearch && newContactResults.map((contact) => (
                  <button
                    key={contact.contact_id}
                    type="button"
                    disabled={sending || openingAppointmentId !== null}
                    onClick={() => openChat(contact)}
                    className="w-full border-b border-slate-100 px-4 py-3 text-left transition-colors hover:bg-emerald-50/60 disabled:opacity-60"
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700">
                        {contact.contact_name?.trim().charAt(0).toUpperCase() || <UserRound className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-800">{contact.contact_name}</span>
                        <span className="mt-1 block truncate text-xs text-slate-500">
                          {contactLabel(contact) || `${contact.appointment_date} · ${contact.appointment_time}`}
                        </span>
                        {openingAppointmentId === contact.appointment_id && <span className="mt-1 block text-xs text-teal-700">Opening chat…</span>}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {!search.trim() && loadingConversations && (
              <p className="p-4 text-sm text-slate-500">Loading conversations…</p>
            )}
            {!search.trim() && !loadingConversations && conversations.length === 0 && (
              <p className="p-4 text-sm leading-6 text-slate-500">No messages yet. Search for a contact to start a conversation.</p>
            )}
            {search.trim() && !loadingConversations && !loadingSearch && matchingConversations.length === 0 && newContactResults.length === 0 && (
              <p className="px-4 py-3 text-sm text-slate-500">No matching conversations or contacts.</p>
            )}
          </div>
        </aside>

        <div className={`${activeConversation ? 'flex' : 'hidden md:flex'} min-h-0 min-w-0 flex-col`}>
          {activeConversation ? (
            <>
              <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                <button type="button" onClick={() => setActiveConversation(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Back to conversations">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsProfileOpen(true)}
                  aria-label={`View ${activeConversation.otherParticipant}'s profile`}
                  className="flex min-w-0 items-center gap-3 rounded-xl px-2 py-1 text-left transition hover:bg-slate-50"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-bold text-teal-800">
                    {activeConversation.otherParticipant?.trim().charAt(0).toUpperCase() || <UserRound className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">{activeConversation.otherParticipant}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {activeConversation.appointment
                        ? `Appointment: ${activeConversation.appointment.date} · ${activeConversation.appointment.time}`
                        : contactLabel(activeProfile)}
                    </span>
                  </span>
                </button>
              </div>

              <div ref={messageListRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4">
                {hasOlderMessages && (
                  <div className="text-center">
                    <button type="button" disabled={loadingOlder} onClick={loadOlderMessages} className="text-xs font-semibold text-teal-700 hover:text-teal-900 disabled:opacity-50">
                      {loadingOlder ? 'Loading…' : 'Load earlier messages'}
                    </button>
                  </div>
                )}
                {messages.map((message, index) => {
                  const ownMessage = message.sender_id === currentUser.id;
                  const previous = messages[index - 1];
                  const next = messages[index + 1];
                  const sameDayAsPrevious = previous && isSameDay(previous.created_at, message.created_at);
                  const sameDayAsNext = next && isSameDay(next.created_at, message.created_at);
                  const sameGroupAsPrevious = previous?.sender_id === message.sender_id && sameDayAsPrevious;
                  const sameGroupAsNext = next?.sender_id === message.sender_id && sameDayAsNext;
                  const deleted = Boolean(message.deleted_at);
                  const peerReadDate = peerLastRead ? new Date(peerLastRead) : null;
                  const isSeen = Boolean(peerReadDate && peerReadDate >= new Date(message.created_at));
                  return (
                    <div key={message.id}>
                      {!sameDayAsPrevious && (
                        <div className="my-4 flex items-center gap-3" aria-label={formatDateSeparator(message.created_at)}>
                          <span className="h-px flex-1 bg-slate-200" />
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{formatDateSeparator(message.created_at)}</span>
                          <span className="h-px flex-1 bg-slate-200" />
                        </div>
                      )}
                      <article className={`group flex items-end gap-2 ${ownMessage ? 'justify-end' : 'justify-start'} ${sameGroupAsPrevious ? 'mt-1' : 'mt-3'}`}>
                        {ownMessage && !deleted && (
                          <button
                            type="button"
                            onClick={() => deleteMessage(message)}
                            disabled={deletingMessageId === message.id}
                            aria-label="Delete message"
                            title="Delete message"
                            className="mb-1 rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 focus:opacity-100 group-hover:opacity-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <div className={`max-w-[85%] px-3.5 py-2.5 ${
                          deleted
                            ? 'rounded-2xl border border-slate-200 bg-slate-100 text-slate-500'
                            : ownMessage
                              ? `bg-teal-700 text-white ${sameGroupAsPrevious ? 'rounded-tr-2xl' : 'rounded-tr-md'} ${sameGroupAsNext ? 'rounded-br-md' : 'rounded-br-2xl'} rounded-bl-2xl rounded-tl-2xl`
                              : `border border-slate-200 bg-white text-slate-800 ${sameGroupAsPrevious ? 'rounded-tl-2xl' : 'rounded-tl-md'} ${sameGroupAsNext ? 'rounded-bl-md' : 'rounded-bl-2xl'} rounded-br-2xl rounded-tr-2xl`
                        }`}>
                          <p className={`whitespace-pre-wrap break-words text-sm ${deleted ? 'italic' : ''}`}>{message.text}</p>
                          {!sameGroupAsNext && (
                            <div className={`mt-1 flex items-center justify-end gap-2 text-[10px] ${ownMessage && !deleted ? 'text-teal-100' : 'text-slate-400'}`}>
                              <time dateTime={message.created_at}>{formatMessageTime(message.created_at)}</time>
                              {ownMessage && !deleted && <span>{isSeen ? 'Seen' : 'Sent'}</span>}
                            </div>
                          )}
                        </div>
                      </article>
                    </div>
                  );
                })}
                {retryMessage && (
                  <article className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900">
                      <p className="whitespace-pre-wrap break-words text-sm">{retryMessage.text}</p>
                      <p className="mt-1 text-[10px]">{sending ? 'Sending…' : 'Not confirmed — retry with the same message ID.'}</p>
                    </div>
                  </article>
                )}
                {loadingMessages && messages.length === 0 && <p className="text-center text-sm text-slate-500">Loading messages…</p>}
                {!loadingMessages && messages.length === 0 && !retryMessage && <p className="py-8 text-center text-sm text-slate-500">No messages yet. Send the first message.</p>}
              </div>

              <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-slate-200 p-3">
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  disabled={Boolean(retryMessage)}
                  maxLength={4000}
                  rows={2}
                  placeholder="Write a message…"
                  aria-label="Message"
                  className="min-h-11 flex-1 resize-y rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-100"
                />
                <button type="submit" disabled={sending || (!retryMessage && !draft.trim())} className="inline-flex h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50">
                  <Send className="h-4 w-4" /> {retryMessage ? 'Retry' : 'Send'}
                </button>
              </form>
            </>
          ) : (
            <div className="hidden flex-1 flex-col items-center justify-center p-8 text-center md:flex">
              <MessageSquare className="h-10 w-10 text-slate-300" />
              <p className="mt-3 text-sm font-medium text-slate-700">Choose a conversation or search for a contact.</p>
              <p className="mt-1 text-xs text-slate-500">Only people connected to your appointments can use this chat.</p>
            </div>
          )}
        </div>
      </div>

      {isProfileOpen && activeProfile && (
        <div className="fixed inset-0 z-[80] flex justify-end">
          <button type="button" aria-label="Close profile details" onClick={() => setIsProfileOpen(false)} className="absolute inset-0 bg-slate-900/40" />
          <aside role="dialog" aria-modal="true" aria-labelledby="chat-profile-title" className="relative z-10 h-full w-full max-w-sm overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Contact profile</p>
                <h3 id="chat-profile-title" className="mt-1 text-xl font-bold text-slate-900">{activeProfile.contact_name}</h3>
              </div>
              <button type="button" onClick={() => setIsProfileOpen(false)} aria-label="Close profile details" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeProfile.contact_role === 'Doctor' ? (
              <div className="mt-6 space-y-4">
                {activeProfile.specialty && <p className="text-sm text-slate-700"><span className="font-semibold">Specialty:</span> {activeProfile.specialty}</p>}
                {activeProfile.office_room && (
                  <p className="flex items-center gap-2 text-sm text-slate-700"><MapPin className="h-4 w-4 text-teal-700" />{activeProfile.office_room}</p>
                )}
                <p className="text-sm text-slate-700">
                  <span className="font-semibold">Experience:</span>{' '}
                  {activeProfile.experience_years === null || activeProfile.experience_years === undefined
                    ? 'Not provided'
                    : `${Number(activeProfile.experience_years)} ${Number(activeProfile.experience_years) === 1 ? 'year' : 'years'}`}
                </p>
                {activeProfile.rating_average !== null && activeProfile.rating_average !== undefined && (
                  <p className="flex items-center gap-2 text-sm text-slate-700">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    <span><span className="font-semibold">Rating:</span> {Number(activeProfile.rating_average).toFixed(1)} / 5</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <p className="text-sm text-slate-700">
                  <span className="font-semibold">Date of birth:</span> {activeBirthDate.date}
                  {activeBirthDate.age !== null && ` (age ${activeBirthDate.age})`}
                </p>
                <p className="text-sm text-slate-700"><span className="font-semibold">Blood type:</span> {activeProfile.blood_type || 'Not provided'}</p>
                <p className="text-sm text-slate-700"><span className="font-semibold">Allergies:</span> {activeProfile.allergies || 'None recorded'}</p>
                {activeProfile.chronic_conditions && <p className="text-sm text-slate-700"><span className="font-semibold">Chronic conditions:</span> {activeProfile.chronic_conditions}</p>}
                {activeProfile.phone && <p className="text-sm text-slate-700"><span className="font-semibold">Phone:</span> {activeProfile.phone}</p>}
              </div>
            )}
          </aside>
        </div>
      )}
      {error && <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </section>
  );
}
