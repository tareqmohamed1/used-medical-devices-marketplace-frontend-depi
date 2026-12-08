// Register — POST /api/auth/register. The backend ALWAYS creates a
// normal User (buyer/seller/donor/beneficiary — one multi-role User
// who can both buy and sell). There is NO role field on this form:
// only an Admin can create Admin/Reviewer accounts, from the Admin
// dashboard. Figma: full name, email, phone (+20 fixed prefix),
// governorate, password (8+), terms checkbox, "We will email you a
// 6-digit code". The auth-only shell (top bar) is rendered by App.tsx.

import { useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { LocationSelects, errText } from '../components/ui'
import { useLang } from '../lib/i18n'

/** Normalise what the user typed after +20: strip a leading 0 or +20, then prepend +20. */
export function normaliseEgyptPhone(rest: string): string {
  let r = rest.trim().replace(/[\s-]/g, '')
  if (r.startsWith('+20')) r = r.slice(3)
  else if (r.startsWith('20') && r.length > 10) r = r.slice(2)
  if (r.startsWith('0')) r = r.slice(1)
  return `+20${r}`
}

export default function Register({
  onDone,
  onLogin,
}: {
  onDone: () => void
  onLogin: () => void
}) {
  const { register } = useAuth()
  const { t, lang } = useLang()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [phoneRest, setPhoneRest] = useState('')
  const [governorateId, setGovernorateId] = useState<number | ''>('')
  const [cityId, setCityId] = useState<number | ''>('')
  const [terms, setTerms] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (governorateId === '' || cityId === '') {
      setError(t('chooseGovCity'))
      return
    }
    if (!terms) {
      setError(t('termsAccept'))
      return
    }
    setError(null)
    setBusy(true)
    try {
      await register({
        fullName,
        email,
        password,
        phoneNumber: normaliseEgyptPhone(phoneRest),
        governorateId,
        cityId,
      })
      onDone()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card auth-card">
      <h2>{t('createAccountTitle')}</h2>
      <p className="muted">{t('createAccountSub')}</p>
      <form onSubmit={submit} className="form">
        <label>
          {t('fullName')}
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Mona Ahmed"
            required
            maxLength={100}
          />
        </label>
        <label>
          {t('email')}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            required
          />
        </label>
        <label>
          {t('phone')}
          <span className="phone-field">
            <span className="phone-prefix" aria-hidden="true">
              +20
            </span>
            <input
              type="tel"
              value={phoneRest}
              onChange={(e) => setPhoneRest(e.target.value)}
              placeholder="1X XXXX XXXX"
              required
              maxLength={20}
              aria-label={t('phone')}
            />
          </span>
        </label>
        <LocationSelects
          governorateId={governorateId}
          cityId={cityId}
          onChange={(g, c) => {
            setGovernorateId(g)
            setCityId(c)
          }}
        />
        <label>
          {t('passwordMin')}
          <span className="password-field">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              required
              minLength={8}
            />
            <button
              type="button"
              className="eye-btn"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t('hidePassword') : t('showPassword')}
              title={showPassword ? t('hidePassword') : t('showPassword')}
            >
              {showPassword ? '◉' : '👁'}
            </button>
          </span>
          <span className="muted small">{t('passwordHelper')}</span>
        </label>
        <label className="row" style={{ fontWeight: 400 }}>
          <input
            type="checkbox"
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
            style={{ width: 'auto', minHeight: 0 }}
          />
          <span>
            {lang === 'ar' ? (
              <>
                أوافق على{' '}
                <button type="button" className="link-btn">
                  الشروط
                </button>{' '}
                و
                <button type="button" className="link-btn">
                  سياسة الخصوصية
                </button>
              </>
            ) : (
              <>
                I accept the{' '}
                <button type="button" className="link-btn">
                  {t('terms')}
                </button>{' '}
                and{' '}
                <button type="button" className="link-btn">
                  {t('privacy')} Policy
                </button>
              </>
            )}
          </span>
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn-gradient" disabled={busy}>
          {busy ? t('creatingAccount') : t('createAccountBtn')}
        </button>
      </form>
      <p className="muted small centered-note">{t('emailCodeNote')}</p>
      <p className="muted small centered-note">
        {t('alreadyMember')}{' '}
        <button type="button" className="link-btn" onClick={onLogin}>
          {t('navSignIn')}
        </button>
      </p>
      <div className="auth-foot">
        <span>🔒 {t('appName')}</span>
        <span>
          {t('privacy')} • {t('terms')}
        </span>
      </div>
    </section>
  )
}
