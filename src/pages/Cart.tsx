// Cart + checkout — the cart itself is local state only (see lib/cart).
// Figma flow, 3 steps:
//   1. "My Order" — green "Review Process Active" banner, items with
//      thumbnails, Order Summary card (items / subtotal / total
//      estimated), "Proceed to Checkout".
//   2. "Submit your order" — stepper 01 personal details / 02 Review &
//      online payment / 03 confirmation; delivery address fields;
//      online payment ONLY (no COD); escrow held until delivery
//      inspection; order card shows the ACTUAL cart (this fixes the
//      Figma inconsistency where checkout showed one device while the
//      cart had three): price + shipping + commission 0% = total.
//   3. "Order Placed!" — success card, RC- order number, 2–3 business
//      days, Confirmed, "Continue Shopping".
// Checkout creates ONE order per device (POST /api/orders) and pays it
// with the simulated MockGateway (POST /api/orders/{id}/pay).
// Total = device price + shipping fee (GET /api/shipping-fees/quote),
// commission is 0% at first. Donations are never in the cart.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { ErrorBox, LocationSelects, errText, fmt } from '../components/ui'
import type { OrderDto, UserDto } from '../lib/types'
import { useLang } from '../lib/i18n'

function demoCartDevice(
  id: number,
  name: string,
  brand: string,
  model: string,
  governorateName: string,
  cityName: string,
  condition: string,
  listingPrice: number,
  listingType: string,
  status: string,
  hasVerifiedBadge: boolean,
): import('../lib/types').DeviceDto {
  return {
    id,
    ownerId: 0,
    ownerName: 'Mariam Hassan',
    governorateId: 0,
    governorateName,
    cityId: 0,
    cityName,
    name,
    brand,
    model,
    yearOfPurchase: 2023,
    listingPrice,
    listingType,
    status,
    condition,
    hasVerifiedBadge,
    mediaUrls: [],
    createdAt: '',
    updatedAt: '',
  }
}

interface Quote { deviceId: number; fee: number }

type Step = 'review' | 'checkout' | 'placed'

export default function Cart({ onShop }: { onShop: () => void }) {
  const { items, remove, clear } = useCart()
  const { user } = useAuth()
  const [step, setStep] = useState<Step>('review')
  const [profile, setProfile] = useState<UserDto | null>(null)
  const [recipientName, setRecipientName] = useState('')
  const [mobile, setMobile] = useState('')
  const [street, setStreet] = useState('')
  const [building, setBuilding] = useState('')
  const [deliveryNote, setDeliveryNote] = useState('')
  const [agree, setAgree] = useState(false)
  const [govId, setGovId] = useState<number | ''>('')
  const [cityId, setCityId] = useState<number | ''>('')
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [cardHolder, setCardHolder] = useState('Mona Buyer')
  const [cardNumber, setCardNumber] = useState('4242424242424242')
  const [expiry, setExpiry] = useState('12/30')
  const [cvv, setCvv] = useState('123')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<OrderDto[]>([])
  const { t } = useLang()

  useEffect(() => {
    api
      .getMyProfile()
      .then((p) => {
        setProfile(p)
        setRecipientName(p.fullName)
        setMobile(p.phoneNumber)
        setGovId(p.governorateId)
        setCityId(p.cityId)
      })
      .catch(() => undefined)
  }, [])

  // Shipping quote per item once a delivery governorate is chosen:
  // from the seller's governorate (the device owner's) to the delivery one.
  useEffect(() => {
    if (govId === '') {
      setQuotes([])
      return
    }
    let alive = true
    Promise.all(
      items.map(async (d) => ({
        deviceId: d.id,
        fee: (await api.shippingQuote(d.governorateId, govId)).fee,
      })),
    )
      .then((q) => {
        if (alive) setQuotes(q)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [govId, items])

  // Figma demo cart — shown ONLY as clearly-labelled illustrative
  // content when the real cart is empty. Prices are the CORRECTED
  // ones: blood pressure monitor 1,200 EGP (not the spec's conflicting
  // 3,000), so the two sale items subtotal 6,200 EGP.
  const demoItems: import('../lib/types').DeviceDto[] = [
    demoCartDevice(-3, 'Blood pressure monitor', 'Omron', 'M3 Comfort', 'Alexandria', 'Smouha', 'Very good', 1200, 'Sale', 'Available', true),
    demoCartDevice(-2, 'Manual wheelchair', 'Karma', 'S-Ergo 115', 'Giza', 'Dokki', 'Very good', 0, 'Donation', 'PendingCheck', false),
    demoCartDevice(-1, 'Oxygen concentrator', 'Philips', 'EverFlo', 'Cairo', 'Nasr City', 'Good', 5000, 'Sale', 'Available', false),
  ]
  const showingDemo = items.length === 0 && done.length === 0
  const displayItems = showingDemo ? demoItems : items
  const allAccepted = displayItems.every((d) => d.status === 'Available')

  const feeFor = (deviceId: number) => quotes.find((q) => q.deviceId === deviceId)?.fee ?? 0
  const subtotal = displayItems.reduce((s, d) => s + d.listingPrice, 0)
  const shippingTotal = items.reduce((s, d) => s + feeFor(d.id), 0)
  const grandTotal = subtotal + shippingTotal

  async function checkout(e: FormEvent) {
    e.preventDefault()
    if (govId === '' || cityId === '' || items.length === 0 || !agree) return
    setBusy(true)
    setError(null)
    const created: OrderDto[] = []
    try {
      // One order per device — the backend models one device per order.
      const address = [street, building, deliveryNote].filter(Boolean).join(' · ')
      for (const d of items) {
        const order = await api.createOrder({
          deviceId: d.id,
          deliveryAddress: address,
          deliveryGovernorateId: govId,
          deliveryCityId: cityId,
        })
        // MockGateway: card details are never stored, only the holder
        // name labels the mock transaction. Payment is Held (escrow)
        // until the buyer accepts the delivery.
        const paid = await api.payOrder(order.id, {
          cardHolder,
          cardNumber,
          expiry,
          cvv,
        })
        created.push(paid)
      }
      setDone(created)
      clear()
      setStep('placed')
    } catch (err) {
      setError(errText(err) + (created.length ? ` (${created.length} ${t('orderCreatedPaid')})` : ''))
      setDone(created)
    } finally {
      setBusy(false)
    }
  }

  // --- Step 3: Order Placed! (Figma success card) ---
  // Real created order number when the API gave one; the spec's
  // #RC-94821 is the labelled illustrative fallback only.
  if (step === 'placed') {
    const firstOrder = done[0]
    const orderNo = firstOrder ? `RC-${firstOrder.id}` : 'RC-94821'
    return (
      <section className="card success-card">
        <div className="success-check" aria-hidden="true">
          ✓
        </div>
        <h2>{t('orderPlaced')}</h2>
        <p className="muted">{t('orderPlacedMsg')}</p>
        <div className="success-summary">
          <div className="row-between" style={{ borderBottom: 'none', padding: '0.25rem 0' }}>
            <span>{t('orderNumberShort')}</span>
            <strong>
              #{orderNo}
              {!firstOrder && (
                <span className="muted small"> ({t('demoOrderNumber')})</span>
              )}
            </strong>
          </div>
          <div className="row-between" style={{ borderBottom: 'none', padding: '0.25rem 0' }}>
            <span>{t('estDelivery')}</span>
            <strong>{t('businessDays')}</strong>
          </div>
          <div className="row-between" style={{ borderBottom: 'none', padding: '0.25rem 0' }}>
            <span>{t('status')}</span>
            <span className="badge">{t('confirmed')}</span>
          </div>
        </div>
        {done.length > 1 && (
          <p className="muted small">
            {done.slice(1).map((o) => `#RC-${o.id} — ${o.deviceName}`).join(' · ')}
          </p>
        )}
        <div className="row" style={{ justifyContent: 'center' }}>
          <button type="button" className="secondary" onClick={onShop}>
            {t('continueShopping')}
          </button>
        </div>
        <div className="auth-foot">
          <span>🔒 {t('appName')}</span>
          <span>
            {t('privacy')} • {t('terms')}
          </span>
        </div>
      </section>
    )
  }

  return (
    <section className="stack">
      {step === 'review' && (
        <div className="cart-page">
          <div>
            <h2>{t('myOrder')}</h2>
            <p className="muted">{t('myOrderHint')}</p>
          </div>
          <div className="privacy-banner">{t('reviewActive')}</div>
          {showingDemo && <p className="muted small">{t('illustrativeCart')}</p>}
          <div className="form-layout">
            <div className="card">
              <ul className="plain-list">
                {displayItems.map((d) => (
                  <li key={d.id} className="row-between">
                    <span className="row">
                      {showingDemo && d.listingType === 'Donation' ? (
                        <span
                          aria-hidden="true"
                          style={{ width: 64, height: 64, borderRadius: 10, flexShrink: 0, background: '#e2e8f0' }}
                        />
                      ) : (
                        <span className="device-media" style={{ width: 64, height: 64, borderRadius: 10, flexShrink: 0 }}>
                          {d.mediaUrls?.[0] ? (
                            <img src={d.mediaUrls[0]} alt="" />
                          ) : (
                            <span className="device-media-placeholder" style={{ fontSize: '1.5rem' }}>
                              {d.name.charAt(0)}
                            </span>
                          )}
                        </span>
                      )}
                      <span>
                        <span className="row">
                          <span
                            className={`badge ${d.listingType === 'Donation' ? 'badge-donation-solid' : ''}`}
                          >
                            {d.listingType === 'Donation' ? t('donation') : t('forSale')}
                          </span>
                          {d.status !== 'Available' && (
                            <span className="badge badge-pink">{d.status}</span>
                          )}
                        </span>
                        <strong>{d.name}</strong>
                        <br />
                        <span className="muted small">
                          {d.brand} · {d.model} | {d.cityName}, {d.governorateName}
                        </span>
                        {!d.hasVerifiedBadge && d.listingType === 'Sale' && (
                          <>
                            <br />
                            <span className="muted small">{t('reportsUnderExam')}</span>
                          </>
                        )}
                      </span>
                    </span>
                    <span>
                      {d.listingType === 'Donation' ? (
                        <strong style={{ color: 'var(--teal)' }}>{t('freeShort')}</strong>
                      ) : (
                        fmt.format(d.listingPrice)
                      )}
                      {!showingDemo && (
                        <button type="button" className="link-btn" onClick={() => remove(d.id)}>
                          {t('remove')}
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card">
              <h3>{t('orderSummary')}</h3>
              <dl className="totals">
                <dt>{t('itemsCount')}</dt>
                <dd>
                  {displayItems.length} {t('devices')}
                </dd>
                <dt>{t('subtotal')}</dt>
                <dd>{fmt.format(subtotal)}</dd>
                <dt>{t('totalEstimated')}</dt>
                <dd>
                  <strong>{fmt.format(subtotal)}</strong>
                </dd>
              </dl>
              <button
                type="button"
                onClick={() => setStep('checkout')}
                disabled={!allAccepted}
              >
                {t('proceedCheckout')}
              </button>
              {!allAccepted && (
                <p className="muted small centered-note">{t('checkoutDisabledNote')}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {step === 'checkout' && (
        <form onSubmit={checkout} className="form">
          <h2>{t('submitOrder')}</h2>
          {/* 3-step progress (Figma): 01 done, 02 current, 03 not done. */}
          <div className="checkout-stepper">
            <ol className="stepper" aria-label="checkout">
              <li className="done">✓ 01 {t('stepPersonal')}</li>
              <li className="active">02 {t('stepReviewPay')}</li>
              <li>03 {t('stepConfirm')}</li>
            </ol>
          </div>
          <div className="form-layout">
            <div className="stack">
              <div className="card">
                <h3>{t('stepPersonal')}</h3>
                <div className="form-row">
                  <label>
                    {t('recipientName')}
                    <input
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      required
                      placeholder="Nour Abdelrahman"
                    />
                  </label>
                  <label>
                    {t('mobileNumber')}
                    <input
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      required
                      placeholder="+20 100 000 0142"
                    />
                  </label>
                </div>
                <LocationSelects
                  governorateId={govId}
                  cityId={cityId}
                  onChange={(g, c) => {
                    setGovId(g)
                    setCityId(c)
                  }}
                />
                <label>
                  {t('streetAddress')}
                  <input
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    required
                    maxLength={500}
                    placeholder="18 Road 9, Maadi"
                  />
                </label>
                <label>
                  {t('buildingFloor')}
                  <input
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    placeholder="Building 18 · Floor 2 · Apartment 4"
                  />
                </label>
                <label>
                  {t('deliveryNote')}
                  <input
                    value={deliveryNote}
                    onChange={(e) => setDeliveryNote(e.target.value)}
                    placeholder={t('callOnArrival')}
                  />
                </label>
                <p className="muted small">
                  {t('locationAuto')} ({profile?.fullName ?? user?.fullName ?? ''})
                </p>
              </div>

              <div className="card">
                <h3>{t('onlinePayment')}</h3>
                <div className="radio-card selected">
                  <input type="radio" checked readOnly aria-label={t('onlinePayment')} />
                  <span>
                    <strong>{t('paySecurely').split(' — ')[0]}</strong>
                    <small>{t('paySecurely').split(' — ').slice(1).join(' — ')}</small>
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: '1.4rem' }} aria-hidden="true">
                    💳
                  </span>
                </div>
                <p className="muted small">🔒 {t('noCardStored')}</p>
                <div className="info-box">
                  <span className="info-icon" aria-hidden="true">
                    🛡
                  </span>
                  <span>
                    <strong>{t('paymentPathBold')}</strong> — {t('paymentPathRest')}
                  </span>
                </div>
                <fieldset>
                  <legend>{t('mockCard')}</legend>
                  <label>
                    {t('cardHolder')}
                    <input value={cardHolder} onChange={(e) => setCardHolder(e.target.value)} required />
                  </label>
                  <div className="form-row">
                    <label>
                      {t('cardNumber')}
                      <input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} required maxLength={19} />
                    </label>
                    <label>
                      {t('expiry')}
                      <input value={expiry} onChange={(e) => setExpiry(e.target.value)} required placeholder="MM/YY" />
                    </label>
                    <label>
                      {t('cvv')}
                      <input value={cvv} onChange={(e) => setCvv(e.target.value)} required maxLength={4} />
                    </label>
                  </div>
                </fieldset>
                <p className="muted small">{t('escrowNote')}</p>
                <label className="row" style={{ fontWeight: 400 }}>
                  <input
                    type="checkbox"
                    checked={agree}
                    onChange={(e) => setAgree(e.target.checked)}
                    style={{ width: 'auto', minHeight: 0 }}
                  />
                  <span>{t('agreeTerms')}</span>
                </label>
              </div>
            </div>

            <div className="stack">
              <div className="card">
                <h3>{t('yourOrder')}</h3>
                {items.map((d, i) => (
                  <div key={d.id} className="row-between">
                    <span className="row">
                      {i === 0 && (
                        <span className="device-media" style={{ width: 64, height: 64, borderRadius: 10, flexShrink: 0 }}>
                          {d.mediaUrls?.[0] ? (
                            <img src={d.mediaUrls[0]} alt="" />
                          ) : (
                            <span className="device-media-placeholder" style={{ fontSize: '1.5rem' }}>
                              {d.name.charAt(0)}
                            </span>
                          )}
                        </span>
                      )}
                      <span>
                        <strong>{d.name}</strong>
                        <br />
                        <span className="muted small">
                          {d.brand} · {d.model}
                        </span>
                        <br />
                        <span className="muted small">
                          {d.condition ?? ''} · RC-{d.id}
                        </span>{' '}
                        {d.hasVerifiedBadge && (
                          <span className="badge">{t('reviewerChecked')}</span>
                        )}
                        <br />
                        <span className="muted small">
                          {t('soldBy')} {d.ownerName ?? '—'} · {d.cityName}, {d.governorateName}
                        </span>
                      </span>
                    </span>
                    <span>{fmt.format(d.listingPrice)}</span>
                  </div>
                ))}
                <dl className="totals">
                  <dt>{t('devices')}</dt>
                  <dd>{fmt.format(subtotal)}</dd>
                  <dt>{t('shipping')}</dt>
                  <dd>{govId === '' ? t('chooseGovQuote') : fmt.format(shippingTotal)}</dd>
                  <dt>{t('commission')}</dt>
                  <dd>{fmt.format(0)}</dd>
                  <dt>{t('totalToPay')}</dt>
                  <dd>
                    <strong>{fmt.format(grandTotal)}</strong>
                  </dd>
                </dl>
                <p className="muted small">{t('allEgp')}</p>
                <ErrorBox error={error} />
                <button type="submit" disabled={busy || !agree}>
                  {busy
                    ? t('creatingOrders')
                    : `${t('confirmToPay')} · ${fmt.format(grandTotal)}`}
                </button>
                <p className="muted small">{t('leaveForProvider')}</p>
              </div>

              <div className="card">
                <h3>{t('whatNext')}</h3>
                <ol className="plain-list">
                  <li>01 — {t('nextPay')}</li>
                  <li>02 — {t('nextAllocated')}</li>
                  <li>03 — {t('nextInspect')}</li>
                </ol>
              </div>
            </div>
          </div>
        </form>
      )}
    </section>
  )
}
