// User dashboard — Figma: kicker "MY ACTIVITY", greeting
// ("Good afternoon, Nour."), 3 stat cards (My devices / Donation
// activity / Purchase payment held), latest purchase card, profile
// card, My devices table, Requests list. Below that, the full order
// list with actions (pay / cancel / inspect / dispute / review) from
// the real API. All numbers are real API data — nothing is invented.
// GET /api/orders, GET /api/donations/requests, GET /api/reviews/mine,
// GET /api/devices/mine.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import {
  DeliveryTimeline,
  ErrorBox,
  Loading,
  Status,
  errText,
  fmt,
  fmtDate,
} from '../components/ui'
import type { DeviceDto, DonationRequestDto, OrderDto, ReviewDto } from '../lib/types'
import { useLang } from '../lib/i18n'

const CANCELLABLE = ['Created', 'PaymentPending', 'Paid', 'Confirmed', 'Reserved']

export default function Dashboard({
  go,
}: {
  go: (view: string, id?: number, kind?: string) => void
}) {
  const { user } = useAuth()
  const [orders, setOrders] = useState<OrderDto[]>([])
  const [donations, setDonations] = useState<DonationRequestDto[]>([])
  const [reviews, setReviews] = useState<ReviewDto[]>([])
  const [devices, setDevices] = useState<DeviceDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [selected, setSelected] = useState<OrderDto | null>(null)
  const [paying, setPaying] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const { t } = useLang()

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const [o, d, r, dev] = await Promise.all([
        api.myOrders(),
        api.myDonationRequests(),
        api.myReviews(),
        api.myDevices(),
      ])
      setOrders(o.items)
      setDonations(d.items)
      setReviews(r.items)
      setDevices(dev.items)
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

  async function act(fn: () => Promise<OrderDto>, okMsg: string) {
    setError(null)
    try {
      const updated = await fn()
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
      setSelected(updated)
      setMsg(okMsg)
    } catch (err) {
      setError(errText(err))
    }
  }

  async function paySelected(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    setPaying(true)
    await act(
      () =>
        api.payOrder(selected.id, {
          cardHolder: 'Mona Buyer',
          cardNumber: '4242424242424242',
          expiry: '12/30',
          cvv: '123',
        }),
      t('paymentHeldMsg'),
    )
    setPaying(false)
  }

  if (loading) return <Loading />
  const latestDelivery = (o: OrderDto) =>
    [...o.deliveries].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const canInspect = (o: OrderDto) => {
    const d = latestDelivery(o)
    return d && (d.status === 'DeliveryAttempt' || d.status === 'Delivered')
  }

  const hour = new Date().getHours()
  const greeting =
    hour < 12 ? t('greetingMorning') : hour < 18 ? t('greetingAfternoon') : t('greetingEvening')
  const firstName = (user?.fullName ?? '').split(' ')[0]
  const latest = orders[0]
  const availableCount = devices.filter((d) => d.status === 'Available').length
  const pendingCount = devices.filter((d) => d.status === 'PendingCheck').length
  const donatedCount = devices.filter((d) => d.status === 'Donated').length
  const inReviewCount = donations.filter((d) => d.status === 'UnderReview' || d.status === 'Pending').length
  const heldAmount = orders
    .filter((o) => ['Paid', 'Confirmed', 'Reserved', 'Shipped', 'DeliveryAttempt'].includes(o.orderStatus))
    .reduce((s, o) => s + o.totalAmount, 0)

  return (
    <section className="stack">
      <div>
        <p className="kicker">{t('myActivityKicker')}</p>
        <h2>
          {greeting}, {firstName}.
        </h2>
        <p className="muted">{t('dashboardSub')}</p>
      </div>
      {msg && <p className="ok">{msg}</p>}
      <ErrorBox error={error} onRetry={load} />

      {/* Figma stat cards. */}
      <div className="stat-grid">
        <div className="stat-card">
          <p className="stat-label">{t('myDevicesStat')}</p>
          <p className="stat-num">{devices.length}</p>
          <p className="stat-sub">
            {availableCount} {t('availableStat')} · {pendingCount} {t('pendingCheckStat')}
          </p>
        </div>
        <div className="stat-card">
          <p className="stat-label">{t('donationActivity')}</p>
          <p className="stat-num">{donations.length}</p>
          <p className="stat-sub">
            {donatedCount} {t('donatedStat')} · {inReviewCount} {t('inReviewStat')}
          </p>
        </div>
        <div className="stat-card">
          <p className="stat-label">{t('paymentHeldStat')}</p>
          <p className="stat-num">{fmt.format(heldAmount)}</p>
          <p className="stat-sub">{t('paymentHeldSub')}</p>
        </div>
      </div>

      <div className="dash-layout">
        <div className="dash-left">
        {/* Latest purchase (Figma "Your latest purchase"). */}
        <div className="card">
          <h3>{t('latestPurchase')}</h3>
          <p className="muted small">
            {t('afterPurchaseView')} · {t('order')} RC-{latest?.id ?? '—'}
          </p>
          {!latest ? (
            <p className="muted">{t('noOrders')}</p>
          ) : (
            <div className="latest-purchase">
              <div className="latest-purchase-media" aria-hidden="true">
                {(latest.deviceName ?? '?').charAt(0)}
              </div>
              <div className="latest-purchase-body">
                <p>
                  {['Completed', 'Accepted'].includes(latest.orderStatus) ? (
                    <span className="badge">{t('acceptedStat')}</span>
                  ) : (
                    <Status value={latest.orderStatus} />
                  )}
                </p>
                <p>
                  <strong>{latest.deviceName}</strong>
                </p>
                <p className="price">{fmt.format(latest.totalAmount)}</p>
                <p className="muted small">{fmtDate(latest.createdAt)}</p>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setSelected(latest)}
                >
                  {t('details')}
                </button>
              </div>
            </div>
          )}
        </div>


      {/* My devices table (Figma). */}
      <div className="card">
        <h3>{t('myDevicesTitle')}</h3>
        {devices.length === 0 ? (
          <p className="muted">{t('myDevicesEmpty')}</p>
        ) : (
          <>
            <table className="table">
              <thead>
                <tr>
                  <th>{t('device')}</th>
                  <th>{t('type')}</th>
                  <th>{t('status')}</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d.id}>
                    <td>
                      {d.name}, {d.brand} · {d.model}
                    </td>
                    <td>
                      {d.listingType === 'Donation'
                        ? t('donation')
                        : `${t('forSale')} · ${fmt.format(d.listingPrice)}`}
                    </td>
                    <td>
                      <Status value={d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted small">{t('deviceStates')}</p>
          </>
        )}
      </div>

      {/* Requests (Figma). */}
      <div className="card">
        <h3>{t('requests')}</h3>
        {donations.length === 0 && !orders.some((o) => o.orderStatus === 'Completed') ? (
          <p className="muted">{t('noDonationRequests')}</p>
        ) : (
          <ul className="plain-list">
            {donations.map((d) => (
              <li key={d.id} className="row-between">
                <span>
                  <span className="heart-icon" aria-hidden="true">
                    ♥{' '}
                  </span>
                  {d.deviceName} · {t('donation')} RC-{d.id}
                </span>
                <Status value={d.status} />
              </li>
            ))}
            {orders
              .filter((o) => o.orderStatus === 'Completed')
              .map((o) => (
                <li key={`order-${o.id}`} className="row-between">
                  <span>
                    {o.deviceName} · {t('buyingCompleted')}
                  </span>
                  <span className="badge">{t('acceptedStat')}</span>
                </li>
              ))}
          </ul>
        )}
      </div>
      </div>
      <div className="dash-right">
        {/* Profile card (Figma) — narrow right column. */}
        <div className="card">
          <h3>{t('yourProfile')}</h3>
          <p className="row">
            <span className="profile-avatar-lg" aria-hidden="true">
              {(user?.fullName ?? '?')
                .split(' ')
                .map((w) => w.charAt(0))
                .slice(0, 2)
                .join('')}
            </span>
            <strong>{user?.fullName}</strong>
          </p>
          <p className="muted small">
            {user?.governorateName} · {user?.cityName}
          </p>
          {user?.isEmailVerified && (
            <p>
              <span className="verified-pill">
                <span aria-hidden="true">◉</span> {t('identityVerifiedBadge')}
              </span>
            </p>
          )}
          <p className="muted small">{t('profileLocationNote')}</p>
          <button type="button" className="secondary" onClick={() => go('profile')}>
            {t('manageProfile')}
          </button>
        </div>
      </div>
      </div>

      <div className="card">
        <h3>{t('myOrders')}</h3>
        {orders.length === 0 ? (
          <p className="muted">{t('noOrders')}</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Device</th>
                <th>{t('total')}</th>
                <th>{t('status')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>RC-{o.id}</td>
                  <td>{o.deviceName}</td>
                  <td>{fmt.format(o.totalAmount)}</td>
                  <td>
                    <Status value={o.orderStatus} />
                  </td>
                  <td>
                    <button type="button" className="link-btn" onClick={() => setSelected(o)}>
                      {t('details')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="card">
          <h3>{t('order')} RC-{selected.id} — {selected.deviceName}</h3>
          <p className="muted">
            {selected.buyerName} {t('boughtFrom')} {selected.sellerName} ·{' '}
            {fmt.format(selected.devicePrice)} + {fmt.format(selected.shippingFee)} shipping ·{' '}
            {t('commission')} {selected.commissionPercent}% ({fmt.format(selected.commissionAmount)}) ·{' '}
            {t('total')} <strong>{fmt.format(selected.totalAmount)}</strong>
          </p>
          <p>
            {t('status')}: <Status value={selected.orderStatus} /> ·{' '}
            {selected.deliveryAddress}, {selected.deliveryCityName},{' '}
            {selected.deliveryGovernorateName} · {fmtDate(selected.createdAt)}
          </p>
          <p className="muted small">
            {t('payments')}:{' '}
            {selected.payments.map((p) => `${p.provider} ${fmt.format(p.amount)} (${p.status})`).join(', ') || 'none'}
          </p>
          {latestDelivery(selected) && (
            <>
              <h4>{t('delivery')}</h4>
              <DeliveryTimeline status={latestDelivery(selected)!.status} />
              <p className="muted small">
                {latestDelivery(selected)!.shippingProvider ?? ''}{' '}
                {latestDelivery(selected)!.trackingNumber
                  ? `· Tracking: ${latestDelivery(selected)!.trackingNumber}`
                  : ''}
              </p>
            </>
          )}
          <div className="row">
            {(selected.orderStatus === 'Created' || selected.orderStatus === 'PaymentPending') && (
              <form onSubmit={paySelected} className="row">
                <span className="muted small">{t('mockCard')} 4242…4242, 12/30, 123</span>
                <button type="submit" disabled={paying}>
                  {paying ? t('paying') : `${t('payMock')} ${fmt.format(selected.totalAmount)}`}
                </button>
              </form>
            )}
            {CANCELLABLE.includes(selected.orderStatus) && (
              <button
                type="button"
                className="secondary"
                onClick={() => act(() => api.cancelOrder(selected.id), t('orderCancelled'))}
              >
                {t('cancelOrder')}
              </button>
            )}
            {canInspect(selected) && (
              <>
                <button
                  type="button"
                  onClick={() => act(() => api.inspectOrder(selected.id, 'Accept'), t('deliveryAccepted'))}
                >
                  {t('acceptDelivery')}
                </button>
                <input
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder={t('rejectionReasonPh')}
                />
                <button
                  type="button"
                  className="secondary"
                  onClick={() =>
                    act(
                      () => api.inspectOrder(selected.id, 'Reject', rejectReason || 'Damaged on arrival'),
                      t('deliveryRejected'),
                    )
                  }
                >
                  {t('rejectDelivery')}
                </button>
              </>
            )}
            <button type="button" className="secondary" onClick={() => go('deliveries-order', selected.id)}>
              {t('trackDelivery')}
            </button>
            <button type="button" className="secondary" onClick={() => go('disputes', selected.id)}>
              {t('openDispute')}
            </button>
            {selected.orderStatus === 'Completed' && (
              <button type="button" onClick={() => go('reviews', selected.id, 'order')}>
                {t('writeReview')}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="card">
        <h3>{t('myDonationRequests')}</h3>
        {donations.length === 0 ? (
          <p className="muted">{t('noDonationRequests')}</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Device</th>
                <th>{t('identity')}</th>
                <th>{t('medical')}</th>
                <th>{t('status')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {donations.map((d) => (
                <tr key={d.id}>
                  <td>RC-{d.id}</td>
                  <td>{d.deviceName}</td>
                  <td>
                    <Status value={d.identityStatus} />
                  </td>
                  <td>
                    <Status value={d.medicalStatus} />
                  </td>
                  <td>
                    <Status value={d.status} />
                  </td>
                  <td>
                    {d.status === 'Fulfilled' && (
                      <>
                        <button type="button" className="link-btn" onClick={() => go('deliveries-donation', d.id)}>
                          {t('trackDelivery')}
                        </button>{' '}
                        <button type="button" className="link-btn" onClick={() => go('reviews', d.id, 'donation')}>
                          {t('writeReview')}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <h3>{t('reviewsReceived')}</h3>
        {reviews.length === 0 ? (
          <p className="muted">{t('noReviews')}</p>
        ) : (
          <ul className="plain-list">
            {reviews.map((r) => (
              <li key={r.id}>
                {'★'.repeat(r.rating)}
                {'☆'.repeat(5 - r.rating)} — {r.reviewerUserName}: {r.comment ?? ''}{' '}
                <span className="muted small">{fmtDate(r.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
