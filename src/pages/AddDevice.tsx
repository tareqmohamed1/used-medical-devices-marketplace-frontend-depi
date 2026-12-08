// Add a device — POST /api/devices creates a Draft, then
// POST /api/devices/{id}/submit-for-review sends it to the reviewer
// (Draft → PendingCheck → Technical case → Admin approval → Available).
// A donation listing must have price 0; a sale listing must have price > 0.
// Figma layout: breadcrumb, "Draft · Not published", "Tell us about
// your device.", 4 numbered sections (01 listing type, 02 device
// details, 03 photos & reports, 04 location auto-filled from the
// profile) + dark-green sidebar "A careful review, before it goes
// live." + photo checklist. The Donate variant is the same form with
// "Donate this device" selected and no asking price.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { PREDEFINED_DEVICE_NAMES, errText, fmt } from '../components/ui'
import type { CreateDeviceRequest, DeviceDto, UserDto } from '../lib/types'
import { useLang } from '../lib/i18n'

const CONDITIONS = ['New', 'Like new', 'Very good', 'Good', 'Fair', 'For parts']
const CONDITION_LABELS: Record<string, string> = {
  New: 'conditionNewDesc',
  'Like new': 'conditionLikeNewDesc',
  'Very good': 'conditionVeryGoodDesc',
  Good: 'conditionGoodDesc',
  Fair: 'conditionFairDesc',
  'For parts': 'conditionPartsDesc',
}
const YEARS = Array.from({ length: 26 }, (_, i) => new Date().getFullYear() - i)

export function DeviceForm({
  initial,
  onSaved,
  onEditProfile,
}: {
  initial?: DeviceDto
  onSaved: (d: DeviceDto) => void
  onEditProfile?: () => void
}) {
  const [name, setName] = useState(initial?.name ?? '')
  const [brand, setBrand] = useState(initial?.brand ?? '')
  const [model, setModel] = useState(initial?.model ?? '')
  const [year, setYear] = useState(initial?.yearOfPurchase ?? new Date().getFullYear())
  const [usageDuration, setUsageDuration] = useState(initial?.usageDuration ?? '')
  const [originalPrice, setOriginalPrice] = useState(initial?.originalPrice ? String(initial.originalPrice) : '')
  const [price, setPrice] = useState(initial ? String(initial.listingPrice) : '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [listingType, setListingType] = useState<'Sale' | 'Donation'>(
    (initial?.listingType as 'Sale' | 'Donation') ?? 'Sale',
  )
  const [condition, setCondition] = useState(initial?.condition ?? 'Good')
  const [photoUrl, setPhotoUrl] = useState(initial?.mediaUrls?.[0] ?? '')
  // Local photo previews only (no upload endpoint in this academic
  // build): the photo URL field below is what actually gets saved.
  const [photos, setPhotos] = useState<{ url: string; name: string }[]>([])
  const [reportNames, setReportNames] = useState<string[]>([])
  const [profile, setProfile] = useState<UserDto | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { t } = useLang()

  // Listing location is auto-filled from the profile (Figma §04).
  useEffect(() => {
    api.getMyProfile().then(setProfile).catch(() => undefined)
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      // The backend rejects a donation with a price, and a sale with price 0.
      const body: CreateDeviceRequest = {
        name,
        brand,
        model,
        yearOfPurchase: year,
        usageDuration: usageDuration || undefined,
        originalPrice: originalPrice ? Number(originalPrice) : null,
        listingPrice: listingType === 'Donation' ? 0 : Number(price),
        description: description || undefined,
        listingType,
        condition,
        photoUrl: photoUrl || undefined,
      }
      const created = initial
        ? await api.updateDevice(initial.id, body)
        : await api.createDevice(body)
      // New listings go straight into review (Figma: "Submit for
      // review" is the form's own button). Edits only save — My
      // Devices offers the separate re-submit action.
      const saved = initial ? created : await api.submitDeviceForReview(created.id)
      onSaved(saved)
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="form-layout">
      <form onSubmit={submit} className="form">
        {/* 01 — Listing type */}
        <div className="form-section">
          <h3>
            <span className="section-num">01 /</span> {t('sectionListingType')}
          </h3>
          <div className="form-row" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <label
              className={`radio-card ${listingType === 'Sale' ? 'selected' : ''}`}
            >
              <input
                type="radio"
                name="listingType"
                checked={listingType === 'Sale'}
                onChange={() => setListingType('Sale')}
              />
              <span>
                {t('sellDevice')}
                <small>{t('sellDeviceHint')}</small>
              </span>
            </label>
            <label
              className={`radio-card ${listingType === 'Donation' ? 'selected' : ''}`}
            >
              <input
                type="radio"
                name="listingType"
                checked={listingType === 'Donation'}
                onChange={() => setListingType('Donation')}
              />
              <span>
                {t('donateDevice')}
                <small>{t('donateDeviceHint')}</small>
              </span>
            </label>
          </div>
        </div>

        {/* 02 — Device details */}
        <div className="form-section">
          <h3>
            <span className="section-num">02 /</span> {t('sectionDeviceDetails')}
          </h3>
          <p className="muted small">{t('fieldsRequired')}</p>
          <label>
            {t('deviceName')} *
            <select value={name} onChange={(e) => setName(e.target.value)} required>
              <option value="">{t('deviceNameAll')}</option>
              {[...new Set([...PREDEFINED_DEVICE_NAMES, ...(initial?.name ? [initial.name] : [])])].map(
                (n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ),
              )}
            </select>
          </label>
          <div className="form-row">
            <label>
              {t('brand')} *
              <input value={brand} onChange={(e) => setBrand(e.target.value)} required maxLength={100} placeholder="Drive" />
            </label>
            <label>
              {t('model')} *
              <input value={model} onChange={(e) => setModel(e.target.value)} required maxLength={100} placeholder="10200" />
            </label>
          </div>
          <div className="form-row">
            <label>
              {t('yearOfPurchase')} *
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} required>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('usageDuration')} *
              <input
                value={usageDuration}
                onChange={(e) => setUsageDuration(e.target.value)}
                placeholder="8 months"
                required
              />
            </label>
          </div>
          <div className="form-row">
            <label>
              {t('originalPrice')} *
              <input
                type="number"
                min={0}
                value={originalPrice}
                onChange={(e) => setOriginalPrice(e.target.value)}
                placeholder="2,400"
                required
              />
            </label>
            {listingType === 'Sale' && (
              <label>
                {t('askingPrice')} *
                <input
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="1,200"
                  required
                />
                <span className="muted small">{t('askingPriceSaleOnly')}</span>
              </label>
            )}
          </div>
          <label>
            {t('condition')} *
            <select value={condition} onChange={(e) => setCondition(e.target.value)}>
              {CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {t(CONDITION_LABELS[c] as never)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('description')} *
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              required
              placeholder="Lightweight folding walking frame used at home for eight months. Minor marks on the aluminium frame; hand grips and rubber feet are intact. Includes the frame shown in the photos. Please check sizing and suitability before use."
            />
          </label>
        </div>

        {/* 03 — Photos & optional reports */}
        <div className="form-section">
          <h3>
            <span className="section-num">03 /</span> {t('sectionPhotos')}
          </h3>
          <p className="muted small">{t('photosHint')}</p>
          {photos.length > 0 && (
            <div className="row">
              {photos.map((ph, i) => (
                <figure key={ph.url} style={{ margin: 0, textAlign: 'center' }}>
                  <img
                    src={ph.url}
                    alt={ph.name}
                    style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 10 }}
                  />
                  <figcaption className="muted small">
                    {i === 0 ? t('frontCover') : i === 1 ? t('frameAccessories') : ph.name}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          <div className="upload-tile">
            <strong>{t('addPhotos')} *</strong>
            <span className="small">{t('photosFormat')}</span>
            <label className="link-btn" style={{ cursor: 'pointer' }}>
              {t('chooseFiles')} +
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? [])
                  setPhotos((prev) => [
                    ...prev,
                    ...files.map((f) => ({ url: URL.createObjectURL(f), name: f.name })),
                  ])
                }}
              />
            </label>
            <span className="muted small">{t('photosPreviewNote')}</span>
            <input
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://…"
              aria-label={t('photoUrl')}
            />
          </div>
          <div className="upload-tile">
            <strong>{t('reportsOptional')}</strong>
            <span className="small">{t('reportsFormat')}</span>
            <label className="link-btn" style={{ cursor: 'pointer' }}>
              {t('chooseFiles')} +
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                multiple
                hidden
                onChange={(e) =>
                  setReportNames((prev) => [...prev, ...Array.from(e.target.files ?? []).map((f) => f.name)])
                }
              />
            </label>
            {reportNames.map((n) => (
              <span key={n} className="small">
                📄 {n}
              </span>
            ))}
          </div>
        </div>

        {/* 04 — Listing location (auto-filled from profile) */}
        <div className="form-section">
          <h3>
            <span className="section-num">04 /</span> {t('sectionLocation')}
          </h3>
          <div className="form-row">
            <label>
              {t('governorate')}
              <input className="readonly-input" value={profile?.governorateName ?? '—'} readOnly />
            </label>
            <label>
              {t('city')}
              <input className="readonly-input" value={profile?.cityName ?? '—'} readOnly />
            </label>
          </div>
          <div className="row-between" style={{ borderBottom: 'none' }}>
            <span className="muted small">{t('locationAuto')}</span>
            {onEditProfile && (
              <button type="button" className="link-btn" onClick={onEditProfile}>
                {t('editProfileLocation')} ↗
              </button>
            )}
          </div>
        </div>

        {error && <p className="error">{error}</p>}
        <div className="row-between" style={{ borderBottom: 'none' }}>
          <span className="muted small">{t('submitConfirm')}</span>
          <button type="submit" disabled={busy}>
            {busy ? t('saving') : initial ? t('saveChanges') : `→ ${t('submitForReview')}`}
          </button>
        </div>
      </form>

      {/* Right column (Figma): dark review-flow card, green "cannot
          publish" box, white photo checklist, disclaimer. */}
      <div className="stack">
        <aside className="side-dark" aria-label={t('carefulReview')}>
          <h3>{t('carefulReview')}</h3>
          <ol>
            <li>
              <strong>01 {t('reviewStep1')}</strong>
              <p>{t('reviewStep1d')}</p>
            </li>
            <li>
              <strong>02 {t('reviewStep2')}</strong>
              <p>{t('reviewStep2d')}</p>
            </li>
            <li>
              <strong>03 {t('reviewStep3')}</strong>
              <p>{t('reviewStep3d')}</p>
            </li>
          </ol>
        </aside>
        <div className="info-box">
          <span className="info-icon" aria-hidden="true">
            📋
          </span>
          <span>
            <strong>{t('cannotPublishBold')}</strong> — {t('cannotPublishRest')}
          </span>
        </div>
        <div className="card">
          <h3>{t('photoChecklist')}</h3>
          <ul className="checklist">
            <li>{t('photoCheck1')}</li>
            <li>{t('photoCheck2')}</li>
            <li>{t('photoCheck3')}</li>
            <li>{t('photoCheck4')}</li>
          </ul>
        </div>
        <p className="muted small">{t('reviewDisclaimer')}</p>
      </div>
    </div>
  )
}

export default function AddDevice({
  onDone,
  onEditProfile,
}: {
  onDone: () => void
  onEditProfile?: () => void
}) {
  const { t } = useLang()
  const [saved, setSaved] = useState<DeviceDto | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function submitForReview() {
    if (!saved) return
    setError(null)
    try {
      const d = await api.submitDeviceForReview(saved.id)
      setSaved(d)
      setMsg(`“${d.name}” — ${t('submittedForReview')} (${d.status}).`)
    } catch (err) {
      setError(errText(err))
    }
  }

  return (
    <section>
      <p className="breadcrumb">{t('breadcrumbNewListing')}</p>
      <div className="page-head row-between" style={{ borderBottom: 'none' }}>
        <div>
          <p className="kicker">{t('giveNextChapter')}</p>
          <h2>{t('tellUsDevice')}</h2>
          <p className="muted">{t('tellUsHint')}</p>
        </div>
        <span className="badge badge-amber">{t('draftNotPublished')}</span>
      </div>
      {!saved ? (
        <DeviceForm onSaved={setSaved} onEditProfile={onEditProfile} />
      ) : (
        <div className="stack">
          <p>
            <strong>{saved.name}</strong> — {saved.brand} {saved.model} ·{' '}
            {saved.listingType === 'Donation' ? t('freeDonation') : fmt.format(saved.listingPrice)} ·{' '}
            {t('status')}: {saved.status}
          </p>
          {saved.status !== 'Draft' && (
            <p className="ok">
              “{saved.name}” — {t('submittedForReview')} ({saved.status}).
            </p>
          )}
          {msg && <p className="ok">{msg}</p>}
          {error && <p className="error">{error}</p>}
          {saved.status === 'Draft' && (
            <button type="button" onClick={submitForReview}>
              {t('submitForReview')}
            </button>
          )}
          <button type="button" className="secondary" onClick={onDone}>
            {t('done')} — {t('navMyDevices')}
          </button>
        </div>
      )}
    </section>
  )
}
