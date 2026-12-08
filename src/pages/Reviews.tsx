// Reviews — POST /api/reviews (create one, only after a Completed
// order or a Fulfilled donation), GET /api/reviews/mine (reviews I
// received) and GET /api/reviews/user/{userId} (reviews of one user).
// When orderId / donationRequestId is passed in, the create form shows;
// the two lookups always show.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'
import { ErrorBox, Loading, errText, fmtDate } from '../components/ui'
import type { ReviewDto } from '../lib/types'

function ReviewList({ list }: { list: ReviewDto[] }) {
  const { t } = useLang()
  if (list.length === 0) return <p className="muted">{t('noReviews')}</p>
  return (
    <ul className="plain-list">
      {list.map((r) => (
        <li key={r.id}>
          <strong>{r.reviewerUserName}</strong> · {'★'.repeat(r.rating)}
          {'☆'.repeat(5 - r.rating)}
          <br />
          {r.comment ?? ''}
          <br />
          <span className="muted small">
            {t('reviewedUser')}: {r.reviewedUserName} · {fmtDate(r.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  )
}

export default function Reviews({
  orderId,
  donationRequestId,
  kind,
}: {
  orderId?: number
  donationRequestId?: number
  kind?: 'order' | 'donation'
}) {
  const { t } = useLang()
  // Which transaction is being reviewed? `kind` wins when given,
  // otherwise the id that was passed decides.
  const isDonation =
    kind === 'donation' || (kind === undefined && donationRequestId !== undefined)
  const targetId = isDonation ? donationRequestId : orderId

  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mine, setMine] = useState<ReviewDto[]>([])
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState('')
  const [lookedUp, setLookedUp] = useState<ReviewDto[] | null>(null)

  const loadMine = async () => {
    setLoading(true)
    setError(null)
    try {
      setMine((await api.myReviews()).items)
    } catch (err) {
      setError(errText(err))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    loadMine()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function submitReview(e: FormEvent) {
    e.preventDefault()
    if (targetId === undefined) return
    setError(null)
    try {
      // Exactly one of orderId / donationRequestId — never both.
      await api.createReview(
        isDonation
          ? { donationRequestId: targetId, rating, comment: comment || undefined }
          : { orderId: targetId, rating, comment: comment || undefined },
      )
      setMsg(t('reviewSubmitted'))
      setComment('')
    } catch (err) {
      setError(errText(err))
    }
  }

  async function lookup(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      setLookedUp((await api.reviewsOfUser(Number(userId))).items)
    } catch (err) {
      setError(errText(err))
    }
  }

  if (loading) return <Loading />
  return (
    <section className="stack">
      <h2>{t('reviewsTitle')}</h2>
      {msg && <p className="ok">{msg}</p>}
      <ErrorBox error={error} onRetry={loadMine} />

      {targetId !== undefined && (
        <div className="card">
          <h3>{t('writeReviewTitle')}</h3>
          <p className="muted small">
            {isDonation ? t('reviewForDonation') : t('reviewForOrder')} {targetId}
          </p>
          {/* Only allowed after Completed (order) / Fulfilled (donation) —
              the API rejects anything earlier, so this is just a reminder. */}
          <p className="muted small">
            {t('reviewAfterNote')}
          </p>
          <form onSubmit={submitReview} className="form">
            <label>
              {t('yourRating')}
              <select value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('comment')}
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={1000}
                rows={3}
              />
            </label>
            <button type="submit">{t('submitReview')}</button>
          </form>
        </div>
      )}

      <div className="card">
        <h3>{t('reviewsByUser')}</h3>
        <form onSubmit={lookup} className="form-row">
          <label>
            {t('userIdLabel')}
            <input
              type="number"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
              min={1}
            />
          </label>
          <button type="submit">{t('showReviews')}</button>
        </form>
        {lookedUp !== null && <ReviewList list={lookedUp} />}
      </div>

      <div className="card">
        <h3>{t('reviewsReceived')}</h3>
        <ReviewList list={mine} />
      </div>
    </section>
  )
}
