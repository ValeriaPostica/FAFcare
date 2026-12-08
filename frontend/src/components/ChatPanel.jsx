import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, MessageSquare, Send } from 'lucide-react';

const mergeMessages = (current, incoming) => {
  const messages = new Map(current.map((message) => [message.id, message]));
  incoming.forEach((message) => messages.set(message.id, message));
  return [...messages.values()].sort((a, b) => (
    a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)
  ));
};

const formatMessageTime = (date) => new Date(date).toLocaleString([], {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export default function ChatPanel({ appointments, currentUser, api, unreadCounts = {}, onReadConversation }) {
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [retryMessage, setRetryMessage] = useState(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [openingAppointmentId, setOpeningAppointmentId] = useState(null);
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [error, setError] = useState(null);
  const messageListRef = useRef(null);
  const messagesRef = useRef(messages);
  const lastScrolledMessageId = useRef(null);
  const retryMessageRef = useRef(retryMessage);
  const needsMarkReadRef = useRef(false);
  messagesRef.current = messages;
  retryMessageRef.current = retryMessage;

  const isPatient = currentUser.role?.toLowerCase() === 'patient';
  const chatAppointments = appointments.filter((appointment) => (
    appointment.status?.toLowerCase() !== 'cancelled'
  ));

  const openChat = async (appointment) => {
    setOpeningAppointmentId(appointment.id);
    setError(null);
    try {
      const conversation = await api('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ appointment_id: appointment.id }),
      });
      const savedRetry = sessionStorage.getItem(`chat-pending:${conversation.id}`);
      setMessages([]);
      setRetryMessage(savedRetry ? JSON.parse(savedRetry) : null);
      setHasOlderMessages(false);
      setActiveConversation({
        ...conversation,
        appointment,
        otherParticipant: isPatient ? appointment.doctor : appointment.patientName,
      });
    } catch (requestError) {
      setError(`Chat could not be opened: ${requestError.message}`);
    } finally {
      setOpeningAppointmentId(null);
    }
  };

  useEffect(() => {
    if (!activeConversation) return undefined;

    let active = true;
    let timer;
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
            onReadConversation(activeConversation.appointment.id);
            needsMarkReadRef.current = false;
          } catch (readError) {
            if (active) setError(`Unread status could not be updated: ${readError.message}`);
          }
        }
        if (retryMessageRef.current && incoming.some((message) => message.client_message_id === retryMessageRef.current.client_message_id)) {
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
          timer = setTimeout(() => pollMessages(false), 1500);
        }
      }
    };

    pollMessages(true);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeConversation?.id, api, currentUser.id, onReadConversation]);

  useEffect(() => {
    lastScrolledMessageId.current = null;
  }, [activeConversation]);

  useEffect(() => {
    const latestMessage = messages[messages.length - 1];
    if (latestMessage && latestMessage.id !== lastScrolledMessageId.current && messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      lastScrolledMessageId.current = latestMessage.id;
    }
  }, [messages]);

  const loadOlderMessages = async () => {
    const oldestMessage = messages[0];
    if (!oldestMessage || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const older = await api(
        `/chat/messages/${activeConversation.id}?before_created_at=${encodeURIComponent(oldestMessage.created_at)}&before_id=${oldestMessage.id}`
      );
      setMessages((current) => mergeMessages(older, current));
      setHasOlderMessages(older.length === 100);
    } catch (requestError) {
      setError(`Earlier messages could not be loaded: ${requestError.message}`);
    } finally {
      setLoadingOlder(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    if (sending || (!retryMessage && !draft.trim())) return;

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
    } catch (requestError) {
      setError(`Message was not confirmed. Retry safely: ${requestError.message}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
      <div className="border-b border-slate-200/70 bg-emerald-50/40 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-teal-50 p-2.5 text-teal-700 ring-1 ring-inset ring-teal-100">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Patient–doctor chat</h2>
          </div>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 md:grid-cols-[260px_minmax(0,1fr)]">
        <aside className={`${activeConversation ? 'hidden md:flex' : 'flex'} min-h-0 flex-col border-b border-slate-200 md:border-b-0 md:border-r`}>
          <div className="border-b border-slate-100 px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Appointments</h3>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {chatAppointments.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">Chat becomes available after an appointment is booked.</p>
            ) : chatAppointments.map((appointment) => {
              const participantName = isPatient ? appointment.doctor : appointment.patientName;
              const selected = activeConversation?.appointment.id === appointment.id;
              return (
                <button
                  key={appointment.id}
                  type="button"
                  disabled={sending || openingAppointmentId !== null}
                  onClick={() => openChat(appointment)}
                  className={`w-full border-b border-slate-100 px-4 py-3 text-left transition-colors hover:bg-emerald-50/60 disabled:opacity-60 ${selected ? 'bg-emerald-50' : ''}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="block truncate text-sm font-semibold text-slate-800">{participantName}</span>
                    {unreadCounts[appointment.id] > 0 && (
                      <span aria-label={`${unreadCounts[appointment.id]} unread messages`} className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                        {unreadCounts[appointment.id]}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">{appointment.date} · {appointment.time}</span>
                  {openingAppointmentId === appointment.id && <span className="mt-1 block text-xs text-teal-700">Opening chat…</span>}
                </button>
              );
            })}
          </div>
        </aside>

        <div className={`${activeConversation ? 'flex' : 'hidden md:flex'} min-h-0 min-w-0 flex-col`}>
          {activeConversation ? (
            <>
              <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
                <button type="button" onClick={() => setActiveConversation(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden" aria-label="Back to appointments">
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{activeConversation.otherParticipant}</h3>
                  <p className="text-xs text-slate-500">Appointment: {activeConversation.appointment.date} · {activeConversation.appointment.time}</p>
                </div>
              </div>

              <div ref={messageListRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4">
                {hasOlderMessages && (
                  <div className="text-center">
                    <button type="button" disabled={loadingOlder} onClick={loadOlderMessages} className="text-xs font-semibold text-teal-700 hover:text-teal-900 disabled:opacity-50">
                      {loadingOlder ? 'Loading…' : 'Load earlier messages'}
                    </button>
                  </div>
                )}
                {messages.map((message) => {
                  const ownMessage = message.sender_id === currentUser.id;
                  return (
                    <article key={message.id} className={`flex ${ownMessage ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 ${ownMessage ? 'bg-teal-700 text-white' : 'border border-slate-200 bg-white text-slate-800'}`}>
                        <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>
                        <time className={`mt-1 block text-[10px] ${ownMessage ? 'text-teal-100' : 'text-slate-400'}`} dateTime={message.created_at}>
                          {formatMessageTime(message.created_at)}
                        </time>
                      </div>
                    </article>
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
              <p className="mt-3 text-sm font-medium text-slate-700">Choose an appointment to open its chat.</p>
              <p className="mt-1 text-xs text-slate-500">Only the patient and doctor assigned to the appointment can read these messages.</p>
            </div>
          )}
        </div>
      </div>
      {error && <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
    </section>
  );
}
