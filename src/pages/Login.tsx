// Sign in — POST /api/auth/login. Plain email + password ONLY.
// There is NO role picker here (and none on Register either): the
// role comes from the backend (JWT / GET /api/auth/me) and the app
// redirects by it — Admin → Admin dashboard, Reviewer → Reviewer
// workspace, User → Marketplace. The auth-only shell (top bar with
// the ReCare logo + the opposite auth link) is rendered by App.tsx.

import { useState, type FormEvent } from 'react'
import { useAuth } from '../lib/auth'
import { useLang } from '../lib/i18n'

export default function Login({
  onDone,
  onForgot,
  onRegister,
}: {
  onDone: (user: import('../lib/types').UserDto) => void
  onForgot: () => void
  onRegister: () => void
}) {
  const { t } = useLang()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const user = await login(email.trim(), password)
      onDone(user)
    } catch {
      // Any login failure maps to the Figma line.
      setError(t('loginIncorrect'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card auth-card">
      <h2>{t('signInTitle')}</h2>
      <p className="muted">{t('welcomeBack')}</p>
      <form onSubmit={submit} className="form">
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
          {t('password')}
          <span className="password-field">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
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
        </label>
        {error && (
          <p className="alert-error" role="alert">
            <span className="alert-icon" aria-hidden="true">
              ⚠
            </span>
            {error}
          </p>
        )}
        <p>
          <button type="button" className="link-btn" onClick={onForgot}>
            {t('forgotPassword')}
          </button>
        </p>
        <button type="submit" className="btn-gradient" disabled={busy}>
          {busy ? t('signingIn') : t('navSignIn')}
        </button>
      </form>
      <p className="muted small centered-note">
        {t('noAccount')}{' '}
        <button type="button" className="link-btn" onClick={onRegister}>
          {t('navRegister')}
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
