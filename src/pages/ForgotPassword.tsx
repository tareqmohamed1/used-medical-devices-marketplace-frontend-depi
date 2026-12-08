// Forgot Password — Figma screen. POST /api/auth/forgot-password
// returns a reset token (the backend is a demo: in production the
// token would be e-mailed). The token is shown once, then the user
// continues to the Reset Password screen with its 6 code boxes.

import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'
import { errText } from '../components/ui'

export default function ForgotPassword({
  onSent,
  onBack,
}: {
  onSent: (email: string, token: string) => void
  onBack: () => void
}) {
  const { t } = useLang()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const res = await api.forgotPassword(email.trim())
      onSent(email.trim(), res.resetToken)
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card auth-card">
      <div className="auth-head">
        <div className="auth-icon" aria-hidden="true">
          🔑
        </div>
        <h2>{t('forgotTitle')}</h2>
        <p className="muted">{t('forgotSub')}</p>
      </div>
      <form onSubmit={submit} className="form">
        <label>
          <span className="label-upper">{t('emailAddressLabel')}</span>
          <span className="input-with-icon">
            <span className="input-icon-left" aria-hidden="true">
              ✉
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex.morgan@fintech.io"
              className={valid ? 'has-right-icon' : undefined}
              required
            />
            {valid && (
              <span className="input-icon-right" aria-hidden="true">
                ✓
              </span>
            )}
          </span>
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn-gradient" disabled={busy}>
          {t('sendResetCode')} →
        </button>
      </form>
      <p>
        <button type="button" className="link-btn" onClick={onBack}>
          ← {t('backToSignIn')}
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
