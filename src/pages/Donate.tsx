// Donation request — POST /api/donations/{deviceId}/requests.
// This is a SEPARATE flow from buying: a donation is never in the
// cart and never has a price. The beneficiary submits an identity
// document (NationalId) and a medical document; the backend opens a
// Medical case for a reviewer, and creates an identity verification
// from the NationalId document so an admin can verify it. Both
// identity and medical must be Verified before admin approval.
// Figma layout: privacy banner, 01 personal information (auto-filled
// from the profile), 02 identity documents, 03 medical need &
// supporting evidence, "Verification comes before allocation" panel,
// consent checkbox, "Submit application".

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { errText, fmt } from '../components/ui'
import type { DeviceDto, DonationRequestDto, UserDto } from '../lib/types'
import { useLang } from '../lib/i18n'

export default function Donate({
  device,
  onEditProfile,
}: {
  device: DeviceDto
  onEditProfile?: () => void
}) {
  const [desc, setDesc] = useState('')
  const [medicalUse, setMedicalUse] = useState('')
  const [identityUrl, setIdentityUrl] = useState('')
  const [medicalUrl, setMedicalUrl] = useState('')
  const [consent, setConsent] = useState(false)
  const [identityFile, setIdentityFile] = useState('demo_identity_redacted.pdf')
  const [medicalFile, setMedicalFile] = useState('demo_clinician_note_redacted.pdf')
  const [extraDocs, setExtraDocs] = useState<string[]>([])
  const [profile, setProfile] = useState<UserDto | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<DonationRequestDto | null>(null)
  const { t } = useLang()

  // Personal information is auto-filled from the profile (Figma §01).
  useEffect(() => {
    api.getMyProfile().then(setProfile).catch(() => undefined)
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!consent) {
      setError(t('consentReview'))
      return
    }
    setError(null)
    setBusy(true)
    try {
      const r = await api.createDonationRequest(device.id, {
        requiredDeviceDesc: desc,
        requiredMedicalUse: medicalUse || undefined,
        identityDocumentUrl: identityUrl,
        medicalDocumentUrl: medicalUrl,
      })
      setCreated(r)
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="narrow-col">
      <div className="info-box">
        <span className="info-icon" aria-hidden="true">
          🔒
        </span>
        <span>
          <strong>{t('docsPrivateBold')}</strong> — {t('docsPrivateRest')}
        </span>
      </div>
      <div className="page-head">
        <h2>{t('donateTitle')}</h2>
        <p>
          <strong>{device.name}</strong> — {device.brand} {device.model} ·{' '}
          {device.cityName}, {device.governorateName} · {t('freeDonation')}
        </p>
        <p className="muted">{t('donateHint')}</p>
      </div>

      {created ? (
        <div className="card stack">
          <p className="ok">
            {t('donationSubmitted')} (RC-{created.id}) · {t('identity')}: {created.identityStatus} · {t('medical')}: {created.medicalStatus} · {t('status')}: {created.status}
          </p>
          <p className="muted">{t('followUpdates')}</p>
        </div>
      ) : (
        <form onSubmit={submit} className="form">
          {/* 01 — Personal information */}
          <div className="card">
            <h3>
              <span className="section-num">01 /</span> {t('sectionPersonal')}
            </h3>
            <p className="muted small">{t('illustrativeApp')}</p>
            <div className="form-row">
              <label>
                {t('fullName')} *
                <input value={profile?.fullName ?? ''} readOnly />
              </label>
              <label>
                {t('mobileNumber')} *
                <input value={profile?.phoneNumber ?? ''} readOnly />
              </label>
            </div>
            <label>
              {t('email')} *
              <input value={profile?.email ?? ''} readOnly />
            </label>
            <div className="form-row">
              <label>
                {t('governorate')} *
                <input value={profile?.governorateName ?? ''} readOnly />
              </label>
              <label>
                {t('city')} *
                <input value={profile?.cityName ?? ''} readOnly />
              </label>
            </div>
            <label>
              {t('applyingFor')} *
              <input value={t('applyingMyself')} readOnly />
            </label>
            <div className="row-between" style={{ borderBottom: 'none' }}>
              <span className="muted small">{t('editOrderHint')}</span>
              {onEditProfile && (
                <button type="button" className="link-btn" onClick={onEditProfile}>
                  {t('editOrderInfo')}
                </button>
              )}
            </div>
          </div>

          {/* 02 — Identity documents */}
          <div className="card">
            <h3>
              <span className="section-num">02 /</span> {t('sectionIdentityDocs')}
            </h3>
            <p className="muted small">{t('identityDocsSub')}</p>
            <div className="upload-tile">
              <span aria-hidden="true">📄</span>
              <strong className="file-tile-name">{identityFile}</strong>
              <span className="small">{t('syntheticDoc')}</span>
              <label className="link-btn" style={{ cursor: 'pointer' }}>
                {t('replaceFile')}
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) setIdentityFile(f.name)
                  }}
                />
              </label>
              <input
                value={identityUrl}
                onChange={(e) => setIdentityUrl(e.target.value)}
                required
                placeholder="https://… link to your ID document"
                aria-label={t('identityDocUrl')}
              />
              <span className="small">{t('docUrlNote')}</span>
            </div>
          </div>

          {/* 03 — Medical need & supporting evidence */}
          <div className="card">
            <h3>
              <span className="section-num">03 /</span> {t('sectionMedicalNeed')}
            </h3>
            <p className="muted small">{t('identityDocsSub')}</p>
            <label>
              {t('requestedDevice')} *
              <select value={device.name} onChange={() => undefined} required>
                <option value={device.name}>
                  {device.name} — {device.brand} {device.model}
                </option>
              </select>
            </label>
            <label>
              {t('describeNeed')} *
              <textarea
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                required
                maxLength={1000}
                rows={4}
                placeholder={t('describeNeedExample')}
              />
            </label>
            <label>
              {t('medicalUse')}
              <input
                value={medicalUse}
                onChange={(e) => setMedicalUse(e.target.value)}
                maxLength={500}
                placeholder="e.g. Chronic respiratory condition"
              />
            </label>
            <div className="upload-tile">
              <span aria-hidden="true">📄</span>
              <strong className="file-tile-name">{medicalFile}</strong>
              <span className="small">{t('syntheticMedNote')}</span>
              <label className="link-btn" style={{ cursor: 'pointer' }}>
                {t('replaceFile')}
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) setMedicalFile(f.name)
                  }}
                />
              </label>
              <input
                value={medicalUrl}
                onChange={(e) => setMedicalUrl(e.target.value)}
                required
                placeholder="https://… link to your medical document"
                aria-label={t('medicalDocUrl')}
              />
              <span className="small">{t('docUrlNote')}</span>
            </div>
            <div className="upload-tile">
              <strong>{t('additionalDocs')}</strong>
              <span className="small">{t('additionalDocsHint')}</span>
              <label className="link-btn" style={{ cursor: 'pointer' }}>
                {t('chooseFiles')} +
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  multiple
                  hidden
                  onChange={(e) =>
                    setExtraDocs((prev) => [...prev, ...Array.from(e.target.files ?? []).map((f) => f.name)])
                  }
                />
              </label>
              {extraDocs.map((n) => (
                <span key={n} className="small">
                  📄 {n}
                </span>
              ))}
            </div>
          </div>

          {/* Verification comes before allocation */}
          <div className="info-box">
            <span className="info-icon" aria-hidden="true">
              ℹ
            </span>
            <span>
              <strong>{t('verificationBefore')}</strong> — {t('verificationBeforeD')}
            </span>
          </div>
          <label className="row" style={{ fontWeight: 400 }}>
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              style={{ width: 'auto', minHeight: 0 }}
            />
            <span>{t('consentReview')}</span>
          </label>

          {error && <p className="error">{error}</p>}
          <div className="row-between" style={{ borderBottom: 'none' }}>
            <span className="muted small">
              {t('followUpdates')}
              <br />
              {t('followStatus')}
            </span>
            <button type="submit" disabled={busy}>
              {busy ? t('submitting') : `→ ${t('submitApplication')}`}
            </button>
          </div>
        </form>
      )}
      <p className="muted small">{t('price')}: {fmt.format(0)} — {t('freeDonation')}</p>
    </section>
  )
}
