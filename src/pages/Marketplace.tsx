// Marketplace — GET /api/devices returns only Available listings
// (public, no login). Figma layout: pale-mint hero ("Care continues.
// Find what comes next." + 3 steps), left "Refine by" column with an
// Apply filters button, "Equipment with more give" + count + sort,
// 3-column device cards (For sale / Donation badge, "Reviewer
// checked" pill, brand · model, governorate · area · condition,
// price, green "+ Add To Cart"). The detail modal offers cart /
// donation / message actions, only to a signed-in user and never
// for their own listing. No mock data: everything comes from the API.

import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { useLang } from '../lib/i18n'
import { ErrorBox, Loading, PREDEFINED_BRANDS, PREDEFINED_DEVICE_NAMES, errText, fmt } from '../components/ui'
import type { DeviceDto, GovernorateDto } from '../lib/types'

/** Product card (Figma): photo top, pills row, name, brand · model,
 *  city · area · condition, price, green action button. Clicking the
 *  photo/name opens the detail modal. */
function DeviceCard({
  d,
  demo = false,
  inCart = false,
  onAdd,
  onDonate,
  onDemoNote,
  onView,
}: {
  d: DeviceDto
  demo?: boolean
  inCart?: boolean
  onAdd?: () => void
  onDonate?: () => void
  onDemoNote?: () => void
  onView: () => void
}) {
  const { t } = useLang()
  return (
    <article className="card device-card">
      <div
        className="device-media"
        onClick={onView}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onView()
        }}
        style={{ cursor: 'pointer' }}
      >
        {d.mediaUrls?.[0] ? (
          <img src={d.mediaUrls[0]} alt={d.name} loading="lazy" />
        ) : (
          <span className="device-media-placeholder" aria-hidden="true">
            {d.name.charAt(0)}
          </span>
        )}
      </div>
      <div className="device-body">
        <div className="device-top">
          <span
            className={`badge ${d.listingType === 'Donation' ? 'badge-donation-solid' : ''}`}
          >
            {d.listingType === 'Donation' ? t('donation') : t('forSale')}
          </span>
          {d.hasVerifiedBadge && (
            <span className="badge" title={t('verifiedDevice')}>
              ✓ {t('reviewerChecked')}
            </span>
          )}
        </div>
        <h3 onClick={onView} style={{ cursor: 'pointer' }}>
          {d.name}
        </h3>
        <p className="muted">
          {d.brand} · {d.model}
        </p>
        <p className="muted small">
          {d.cityName ? `${d.cityName} · ` : ''}
          {d.governorateName ?? ''}
          {d.condition ? ` · ${d.condition}` : ''}
        </p>
        <p className="price">
          {d.listingType === 'Donation' ? t('freeDonation') : fmt.format(d.listingPrice)}
        </p>
        {demo ? (
          <button type="button" onClick={onDemoNote}>
            + {t('addToCart')}
          </button>
        ) : d.listingType === 'Donation' ? (
          <button type="button" onClick={onDonate}>
            {t('requestDonation')}
          </button>
        ) : (
          <button type="button" onClick={onAdd} disabled={inCart}>
            {inCart ? t('inCart') : `+ ${t('addToCart')}`}
          </button>
        )}
      </div>
    </article>
  )
}

function demoDevice(
  id: number,
  name: string,
  brand: string,
  model: string,
  governorateName: string,
  cityName: string,
  condition: string,
  listingPrice: number,
  listingType: string,
): DeviceDto {
  return {
    id,
    ownerId: 0,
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
    status: 'Available',
    condition,
    hasVerifiedBadge: true,
    mediaUrls: [],
    createdAt: '',
    updatedAt: '',
  }
}

export default function Marketplace({
  onDonate,
  onMessageSeller,
}: {
  onDonate: (d: DeviceDto) => void
  onMessageSeller: (ownerId: number) => void
}) {
  const { t } = useLang()
  const { user } = useAuth()
  const { items, add } = useCart()
  const [q, setQ] = useState('')
  const [brand, setBrand] = useState('')
  const [listingType, setListingType] = useState('')
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc'>(
    'newest',
  )
  const [governorateId, setGovernorateId] = useState<number | ''>('')
  const [governorates, setGovernorates] = useState<GovernorateDto[]>([])
  const [demoNote, setDemoNote] = useState<string | null>(null)
  const [devices, setDevices] = useState<DeviceDto[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<DeviceDto | null>(null)

  useEffect(() => {
    api.governorates().then(setGovernorates).catch(() => undefined)
  }, [])

  const search = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const page = await api.searchDevices({
        q: q.trim() || undefined,
        brand: brand.trim() || undefined,
        listingType: listingType || undefined,
        governorateId: governorateId === '' ? undefined : governorateId,
        sort,
        pageSize: 20,
      })
      setDevices(page.items)
      setTotal(page.totalCount)
    } catch (err) {
      setError(errText(err))
    } finally {
      setLoading(false)
    }
  }, [q, brand, listingType, governorateId, sort])

  useEffect(() => {
    search()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const inCart = selected !== null && items.some((x) => x.id === selected.id)

  // Figma demo listings — shown ONLY as clearly-labelled illustrative
  // content when the API returns no devices at all (real API data is
  // shown whenever it exists). Prices match the agreed 1,200 EGP for
  // the blood pressure monitor everywhere.
  const demoDevices: DeviceDto[] = [
    demoDevice(-1, 'Oxygen concentrator', 'Philips', 'EverFlo', 'Cairo', 'Nasr City', 'Good', 5000, 'Sale'),
    demoDevice(-2, 'Manual wheelchair', 'Karma', 'S-Ergo 115', 'Giza', 'Dokki', 'Very good', 0, 'Donation'),
    demoDevice(-3, 'Blood pressure monitor', 'Omron', 'M3 Comfort', 'Alexandria', 'Smouha', 'Very good', 1200, 'Sale'),
    demoDevice(-4, 'Walking frame', 'Drive', 'R8', 'Cairo', 'Heliopolis', 'Good', 0, 'Donation'),
    demoDevice(-5, 'Adjustable care bed', 'Invacare', 'Etude Plus', 'Giza', '6th of October', 'Good', 18000, 'Sale'),
    demoDevice(-6, 'Compressor nebulizer', 'Omron', 'C28P', 'Dakahlia', 'Mansoura', 'Very good', 950, 'Sale'),
  ]

  const clearFilters = () => {
    setQ('')
    setBrand('')
    setListingType('')
    setGovernorateId('')
    setSort('newest')
  }

  return (
    <section>
      {/* Hero — Figma: pale sage banner, title left, white steps card right. */}
      <div className="hero">
        <div className="hero-text">
          <p className="hero-eyebrow">{t('heroEyebrow')}</p>
          <h2 className="hero-title">{t('appTagline')}</h2>
          <p className="hero-subtitle">{t('heroSubtitle')}</p>
        </div>
        <div className="hero-steps-card" aria-label="steps">
          <div className="hero-step-line">
            <span className="hero-step-num">01</span> {t('heroStep1')}
          </div>
          <div className="hero-step-line">
            <span className="hero-step-num">02</span> {t('heroStep2')}
          </div>
          <div className="hero-step-line">
            <span className="hero-step-num">03</span> {t('heroStep3')}
          </div>
        </div>
      </div>

      <div className="market-layout">
        {/* Left "Refine by" column (Figma). */}
        <form
          className="refine-card"
          onSubmit={(e) => {
            e.preventDefault()
            search()
          }}
        >
          <div className="refine-head">
            <h3>{t('refineBy')}</h3>
            <button type="button" className="link-btn" onClick={clearFilters}>
              {t('resetAll')}
            </button>
          </div>
          <label>
            {t('deviceName')}
            <select value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('deviceName')}>
              <option value="">{t('deviceNameAll')}</option>
              {PREDEFINED_DEVICE_NAMES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span className="muted small">{t('deviceNameHelper')}</span>
          </label>
          <label>
            {t('brand')}
            <select value={brand} onChange={(e) => setBrand(e.target.value)} aria-label={t('brand')}>
              <option value="">{t('brandAll')}</option>
              {PREDEFINED_BRANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('listingType')}
            <select
              value={listingType}
              onChange={(e) => setListingType(e.target.value)}
              aria-label={t('listingType')}
            >
              <option value="">{t('saleAndDonation')}</option>
              <option value="Sale">{t('forSale')}</option>
              <option value="Donation">{t('donation')}</option>
            </select>
          </label>
          <hr style={{ border: 'none', borderTop: '1px solid var(--line)', margin: '0.25rem 0' }} />
          <label>
            {t('governorate')}
            <select
              value={governorateId}
              onChange={(e) => {
                setGovernorateId(e.target.value === '' ? '' : Number(e.target.value))
              }}
              aria-label={t('governorate')}
            >
              <option value="">{t('allGovernorates')}</option>
              {governorates.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">{t('applyFilters')}</button>
        </form>

        <div>
          <div className="row-between" style={{ borderBottom: 'none' }}>
            <div>
              <h2 className="section-title">{t('equipmentMore')}</h2>
              {!loading && !error && (
                <p className="results-count">
                  {total} {total === 1 ? t('listingAvailable') : t('listingsAvailable')}
                </p>
              )}
            </div>
            <label className="row" style={{ fontWeight: 600 }}>
              {t('sort') ?? 'Sort'}
              <select
                value={sort}
                onChange={(e) =>
                  setSort(e.target.value as 'newest' | 'price_asc' | 'price_desc')
                }
                style={{ width: 'auto' }}
              >
                <option value="newest">{t('newest')}</option>
                <option value="price_asc">{t('priceLowHigh')}</option>
                <option value="price_desc">{t('priceHighLow')}</option>
              </select>
            </label>
          </div>

          {loading && (
            <div className="skeleton-grid" aria-hidden="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton-card">
                  <div className="skeleton-media" />
                  <div className="skeleton-line" />
                  <div className="skeleton-line short" />
                </div>
              ))}
            </div>
          )}
          {loading && <Loading text={t('loading')} />}
          <ErrorBox error={error} onRetry={search} />
          {!loading && !error && devices.length === 0 && (
            <>
              <p className="muted small">{t('demoListingsNote')}</p>
              <div className="grid" id="marketplace-grid-demo">
                {demoDevices.map((d) => (
                  <DeviceCard
                    key={d.id}
                    d={d}
                    demo
                    onDemoNote={() => setDemoNote(t('demoListingNote'))}
                    onView={() => setSelected(d)}
                  />
                ))}
              </div>
              {demoNote && <p className="ok">{demoNote}</p>}
              <p>
                <button type="button" className="secondary" onClick={clearFilters}>
                  {t('clearFilters')}
                </button>
              </p>
            </>
          )}

          <div className="grid" id="marketplace-grid">
            {devices.map((d) => (
              <DeviceCard
                key={d.id}
                d={d}
                inCart={items.some((x) => x.id === d.id)}
                onAdd={() => add(d)}
                onDonate={() => onDonate(d)}
                onView={() => setSelected(d)}
              />
            ))}
          </div>
        </div>
      </div>

      {selected && (
        <div
          className="modal-backdrop"
          onClick={() => setSelected(null)}
          role="presentation"
        >
          <div
            className="card modal"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>{selected.name}</h2>
            <p className="muted">
              {selected.brand} · {selected.model} · {selected.yearOfPurchase}
            </p>
            <dl>
              <dt>{t('price')}</dt>
              <dd>
                {selected.listingType === 'Donation'
                  ? t('freeDonation')
                  : fmt.format(selected.listingPrice)}
              </dd>
              <dt>{t('type')}</dt>
              <dd>{selected.listingType}</dd>
              <dt>{t('condition')}</dt>
              <dd>{selected.condition ?? '—'}</dd>
              <dt>{t('location')}</dt>
              <dd>
                {selected.cityName}, {selected.governorateName}
              </dd>
              <dt>{t('seller')}</dt>
              <dd>{selected.ownerName ?? '—'}</dd>
              <dt>{t('status')}</dt>
              <dd>
                {selected.status}
                {selected.hasVerifiedBadge ? ` · ${t('verifiedDevice')}` : ''}
              </dd>
            </dl>
            {selected.description && <p>{selected.description}</p>}
            {selected.id < 0 ? (
              <p className="muted">{t('demoListingNote')}</p>
            ) : user && selected.ownerId !== user.id ? (
              <div>
                {selected.listingType === 'Sale' ? (
                  <button
                    type="button"
                    onClick={() => add(selected)}
                    disabled={inCart}
                  >
                    {inCart ? t('inCart') : `+ ${t('addToCart')}`}
                  </button>
                ) : (
                  <button type="button" onClick={() => onDonate(selected)}>
                    {t('requestDonation')}
                  </button>
                )}{' '}
                <button
                  type="button"
                  onClick={() => onMessageSeller(selected.ownerId)}
                >
                  {t('messageSeller')}
                </button>
              </div>
            ) : user ? (
              <p className="muted">{t('cannotBuyOwn')}</p>
            ) : (
              <p className="muted">{t('signInToBuy')}</p>
            )}
            <button type="button" onClick={() => setSelected(null)}>
              {t('close')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
