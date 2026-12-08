// Notifications — GET /api/notifications (my notifications),
// POST /api/notifications/{id}/read (mark one read),
// POST /api/notifications/read-all (mark all read).
// The "unread only" filter is client-side: the list is already loaded,
// we just hide the read ones.

import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'
import { ErrorBox, Loading, errText, fmtDate } from '../components/ui'
import type { NotificationDto } from '../lib/types'

export default function Notifications() {
  const { t } = useLang()
  const [list, setList] = useState<NotificationDto[]>([])
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setList((await api.notifications()).items)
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

  async function markRead(id: number) {
    try {
      const updated = await api.markNotificationRead(id)
      setList((prev) => prev.map((n) => (n.id === id ? updated : n)))
    } catch (err) {
      setError(errText(err))
    }
  }

  async function markAll() {
    try {
      await api.markAllNotificationsRead()
      setList((prev) => prev.map((n) => ({ ...n, isRead: true })))
    } catch (err) {
      setError(errText(err))
    }
  }

  // Client-side filter — no second request.
  const shown = unreadOnly ? list.filter((n) => !n.isRead) : list

  if (loading) return <Loading />
  return (
    <section className="stack">
      <h2>{t('notificationsTitle')}</h2>
      <ErrorBox error={error} onRetry={load} />
      <div className="card">
        <div className="form-row">
          <button type="button" onClick={markAll}>
            {t('markAllRead')}
          </button>
          <label>
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
            />{' '}
            {t('unreadOnly')}
          </label>
        </div>
        {shown.length === 0 ? (
          <p className="muted">{t('noNotifications')}</p>
        ) : (
          <ul className="plain-list">
            {shown.map((n) => (
              <li key={n.id}>
                {/* Unread items get a bold title + an "unread" mark. */}
                {n.isRead ? (
                  <span>{n.title}</span>
                ) : (
                  <strong>
                    {n.title} <span className="muted small">({t('unread')})</span>
                  </strong>
                )}
                {n.body ? <p className="muted small">{n.body}</p> : null}
                <p className="muted small">
                  {n.type} · {fmtDate(n.createdAt)}
                </p>
                {!n.isRead && (
                  <button type="button" className="link-btn" onClick={() => markRead(n.id)}>
                    {t('markAsRead')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
