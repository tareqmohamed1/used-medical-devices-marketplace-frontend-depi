// Reset Password — Figma screen: 6 single-digit code boxes (the
// code from Forgot Password — the 6 boxes ARE the code), new
// password + confirm, dark-green button, then the "Password Reset!"
// success card. POST /api/auth/reset-password is a real backend
// endpoint. The stored token is used on submit when it is not
// 6 digits (e.g. a longer demo token); the email and token fields
// are intentionally not shown — the code boxes are the code.

import { useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'
import { errText } from '../components/ui'
import CodeBoxes from '../components/CodeBoxes'

export default function ResetPassword({
  email: initialEmail,
  token: initialToken,
  onBack,
  onResend,
}: {
  email: string
  token: string
  onBack: () => void
  onResend: () => void
}) {
  const { t } = useLang()
  // The demo token is shown as 6 boxes when it is 6 digits.
  const [code, setCode] = useState<string[]>(() =>
    /^[0-9]{6}$/.test(initialToken) ? initialToken.split('') : ['', '', '', '', '', ''],
  )
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (newPassword !== confirmPassword) {
      setError(t('passwordHelper'))
      return
    }
    setError(null)
    setBusy(true)
    try {
      // The 6 boxes are the code when they are filled; otherwise the
      // stored token from Forgot Password is used.
      const codeValue = code.join('')
      await api.resetPassword(
        initialEmail.trim(),
        codeValue.length === 6 ? codeValue : initialToken.trim(),
        newPassword,
      )
      setDone(true)
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <section className="card auth-card success-card">
        <div className="success-check" aria-hidden="true">
          ✓
        </div>
        <h2>{t('resetSuccessTitle')}</h2>
        <p className="muted">{t('resetSuccessMsg')}</p>
        <button type="button" className="btn-gradient" onClick={onBack}>
          {t('backToLogin')} →
        </button>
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
    <section className="card auth-card">
      <h2>{t('resetTitle')}</h2>
      <form onSubmit={submit} className="form">
        <div>
          <div className="label-row">
            <span className="label-upper">{t('verificationCodeLabel')}</span>
            <button type="button" className="link-btn" onClick={onResend}>
              {t('resendCode')}
            </button>
          </div>
          <CodeBoxes value={code} onChange={setCode} />
        </div>
        <label>
          <span className="label-upper">{t('newPasswordLabel')}</span>
          <span className="input-with-icon">
            <span className="input-icon-left" aria-hidden="true">
              🔒
            </span>
            <input
              type={showNew ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="has-right-icon"
              required
              minLength={8}
            />
            <button
              type="button"
              className="eye-btn"
              onClick={() => setShowNew((v) => !v)}
              aria-label={showNew ? t('hidePassword') : t('showPassword')}
              title={showNew ? t('hidePassword') : t('showPassword')}
            >
              {showNew ? '◉' : '👁'}
            </button>
          </span>
        </label>
        <label>
          <span className="label-upper">{t('confirmNewPasswordLabel')}</span>
          <span className="input-with-icon">
            <span className="input-icon-left" aria-hidden="true">
              🔒
            </span>
            <input
              type={showConfirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="has-right-icon"
              required
              minLength={8}
            />
            <button
              type="button"
              className="eye-btn"
              onClick={() => setShowConfirm((v) => !v)}
              aria-label={showConfirm ? t('hidePassword') : t('showPassword')}
              title={showConfirm ? t('hidePassword') : t('showPassword')}
            >
              {showConfirm ? '◉' : '👁'}
            </button>
          </span>
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn-gradient" disabled={busy}>
          {t('resetPasswordBtn')}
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
