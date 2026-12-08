// Messaging — GET /api/messages (my conversations), GET
// /api/messages/{id} (one thread, with its messages), POST
// /api/messages/{id}/messages to reply, POST /api/messages/start
// to start a conversation with another user (e.g. a seller).
// NOTE: the route is /api/messages (MessagesController), not
// /api/conversations — only the DTOs are called ConversationDto.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ErrorBox, Loading, errText, fmtDate } from '../components/ui'
import type { ConversationDto } from '../lib/types'
import { useLang } from '../lib/i18n'

export default function Messages({ startWithUserId }: { startWithUserId?: number }) {
  const { user } = useAuth()
  const [list, setList] = useState<ConversationDto[]>([])
  const [selected, setSelected] = useState<ConversationDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [body, setBody] = useState('')
  const [otherId, setOtherId] = useState(startWithUserId ? String(startWithUserId) : '')
  const { t } = useLang()

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setList((await api.conversations()).items)
    } catch (err) {
      setError(errText(err))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function open(id: number) {
    try {
      setSelected(await api.getConversation(id))
    } catch (err) {
      setError(errText(err))
    }
  }

  async function start(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      const c = await api.startConversation({ otherUserId: Number(otherId) })
      setSelected(c)
      await load()
    } catch (err) {
      setError(errText(err))
    }
  }

  async function send(e: FormEvent) {
    e.preventDefault()
    if (!selected || !body.trim()) return
    setError(null)
    try {
      await api.sendMessage(selected.id, body.trim())
      setBody('')
      await open(selected.id)
      await load()
    } catch (err) {
      setError(errText(err))
    }
  }

  const otherName = (c: ConversationDto) =>
    c.user1Id === user?.id ? c.user2Name : c.user1Name

  if (loading) return <Loading />
  return (
    <section className="stack">
      <h2>{t('messagesTitle')}</h2>
      <ErrorBox error={error} onRetry={load} />
      <div className="card">
        <h3>{t('startConversation')}</h3>
        <form onSubmit={start} className="form-row">
          <label>
            {t('otherUserId')}
            <input type="number" value={otherId} onChange={(e) => setOtherId(e.target.value)} required min={1} />
          </label>
          <button type="submit">{t('start')}</button>
        </form>
        <p className="muted small">
          {t('startHint')}
        </p>
      </div>
      <div className="split">
        <div className="card">
          <h3>{t('conversations')}</h3>
          {list.length === 0 ? (
            <p className="muted">{t('noConversations')}</p>
          ) : (
            <ul className="plain-list">
              {list.map((c) => (
                <li key={c.id}>
                  <button type="button" className="link-btn" onClick={() => open(c.id)}>
                    <strong>{otherName(c) ?? `User ${c.user1Id === user?.id ? c.user2Id : c.user1Id}`}</strong>
                    {c.deviceName ? ` · ${c.deviceName}` : ''}
                    {c.unreadCount > 0 ? ` (${c.unreadCount} ${t('unread')})` : ''}
                    <br />
                    <span className="muted small">{c.lastMessageBody ?? t('noMessagesYet')}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          {selected ? (
            <>
              <h3>{t('conversationWith')} {otherName(selected)}</h3>
              <div className="messages">
                {selected.messages.length === 0 && <p className="muted">{t('noMessagesHello')}</p>}
                {selected.messages.map((m) => (
                  <p key={m.id} className={m.senderId === user?.id ? 'msg mine' : 'msg'}>
                    <strong>{m.senderName}:</strong> {m.body}
                    <br />
                    <span className="muted small">{fmtDate(m.sentAt)}</span>
                  </p>
                ))}
              </div>
              <form onSubmit={send} className="form-row">
                <input
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={t('writeMessage')}
                  required
                  maxLength={2000}
                />
                <button type="submit">{t('send')}</button>
              </form>
            </>
          ) : (
            <p className="muted">{t('pickConversation')}</p>
          )}
        </div>
      </div>
    </section>
  )
}
