// Profile page — GET/PUT /api/users/me, plus identity verification
// (POST/GET /api/users/me/identity-verification). Identity is the
// gate for donation requests: an admin must verify it before a
// donation can be approved (backend BR-10).

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ErrorBox, LocationSelects, Loading, Status, errText, fmtDate } from '../components/ui'
import type { IdentityVerificationDto, UserDto } from '../lib/types'
import { useLang } from '../lib/i18n'

export default function Profile() {
  const { refresh } = useAuth()
  const { t } = useLang()
  const [profile, setProfile] = useState<UserDto | null>(null)
  const [identity, setIdentity] = useState<IdentityVerificationDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [fullName, setFullName] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [profilePictureUrl, setProfilePictureUrl] = useState('')
  const [governorateId, setGovernorateId] = useState<number | ''>('')
  const [cityId, setCityId] = useState<number | ''>('')
  const [docType, setDocType] = useState('NationalId')
  const [docUrl, setDocUrl] = useState('')

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const p = await api.getMyProfile()
      setProfile(p)
      setFullName(p.fullName)
      setPhoneNumber(p.phoneNumber)
      setProfilePictureUrl(p.profilePictureUrl ?? '')
      setGovernorateId(p.governorateId)
      setCityId(p.cityId)
      // No verification yet is a 404 from the API — that just means "none".
      setIdentity(await api.getMyIdentityVerification().catch(() => null))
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

  async function save(e: FormEvent) {
    e.preventDefault()
    if (governorateId === '' || cityId === '') return
    setError(null)
    setMsg(null)
    try {
      const p = await api.updateMyProfile({
        fullName,
        phoneNumber,
        profilePictureUrl: profilePictureUrl || null,
        governorateId,
        cityId,
      })
      setProfile(p)
      setMsg(t('profileUpdated'))
      await refresh()
    } catch (err) {
      setError(errText(err))
    }
  }

  async function submitIdentity(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setMsg(null)
    try {
      const v = await api.submitIdentityVerification(docType, docUrl)
      setIdentity(v)
      setMsg(t('identitySubmitted'))
    } catch (err) {
      setError(errText(err))
    }
  }

  if (loading) return <Loading />
  if (!profile) return <ErrorBox error={error ?? 'Could not load your profile.'} onRetry={load} />

  return (
    <section className="stack">
      <div className="card">
        <h2>{t('profileTitle')}</h2>
        <p className="muted">
          {profile.email} · {t('roles')}: {profile.roles.join(', ') || 'User'} · {t('rating')}:{' '}
          {profile.averageRating.toFixed(1)} ★ ({profile.completedTransactions} {t('completed')})
        </p>
        <p className="muted small">
          {t('verification')}: {profile.verificationStatus} · {t('emailVerified')}:{' '}
          {profile.isEmailVerified ? t('yes') : t('no')} · {t('joined')} {fmtDate(profile.createdAt)}
        </p>
        <form onSubmit={save} className="form">
          <label>
            {t('fullName')}
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </label>
          <label>
            {t('phone')}
            <input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} required />
          </label>
          <label>
            {t('profilePictureUrl')}
            <input value={profilePictureUrl} onChange={(e) => setProfilePictureUrl(e.target.value)} />
          </label>
          <LocationSelects
            governorateId={governorateId}
            cityId={cityId}
            onChange={(g, c) => {
              setGovernorateId(g)
              setCityId(c)
            }}
          />
          {msg && <p className="ok">{msg}</p>}
          <ErrorBox error={error} />
          <button type="submit">{t('saveProfile')}</button>
        </form>
      </div>

      <div className="card">
        <h2>{t('identityTitle')}</h2>
        <p className="muted">
          {t('identityHint')}
        </p>
        {identity ? (
          <p>
            <Status value={identity.status} /> {identity.documentType} · submitted{' '}
            {fmtDate(identity.submittedAt)}
            {identity.reviewNotes ? ` · Admin note: ${identity.reviewNotes}` : ''}
          </p>
        ) : (
          <p className="muted">{t('identityNone')}</p>
        )}
        {(!identity || identity.status === 'Rejected') && (
          <form onSubmit={submitIdentity} className="form">
            <label>
              {t('documentType')}
              <select value={docType} onChange={(e) => setDocType(e.target.value)}>
                <option value="NationalId">{t('nationalId')}</option>
                <option value="Passport">{t('passport')}</option>
                <option value="DrivingLicense">{t('drivingLicence')}</option>
              </select>
            </label>
            <label>
              {t('documentUrl')}
              <input
                value={docUrl}
                onChange={(e) => setDocUrl(e.target.value)}
                placeholder="https://… link to your ID document"
                required
              />
            </label>
            <button type="submit">{t('submitIdentity')}</button>
          </form>
        )}
      </div>
    </section>
  )
}
