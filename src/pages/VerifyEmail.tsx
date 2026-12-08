// Verify Your Email — Figma screen: envelope icon in a light
// rounded circle, 6 single-digit code boxes (first auto-focused
// with a green border), "Verify Email" button.
// HONEST LIMITATION: the backend has NO email-verification endpoint
// (no POST /api/auth/verify-email in AuthController, and registration
// signs the user in straight away), so this screen cannot verify
// anything yet. It shows the Figma layout and says so plainly —
// it never fakes a success.

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLang } from '../lib/i18n'

export default function VerifyEmail({ onBack }: { onBack: () => void }) {
  const { t } = useLang()
  const [code, setCode] = useState<string[]>(['', '', '', '', '', ''])
  const refs = useRef<(HTMLInputElement | null)[]>([])

  // First OTP box is auto-focused on load (green border via CSS).
  useEffect(() => {
    refs.current[0]?.focus()
  }, [])

  const setDigit = (i: number, d: string) => {
    const next = [...code]
    next[i] = d.replace(/\D/g, '').slice(-1)
    setCode(next)
    if (d && i < 5) refs.current[i + 1]?.focus()
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    // No backend endpoint exists for this — see the file header.
    // The note below is shown instead of a fake success.
  }

  return (
    <section className="card auth-card">
      <div className="auth-head">
        <div className="auth-icon-circle" aria-hidden="true">
          ✉
        </div>
        <h2>{t('verifyEmailTitle')}</h2>
        <p className="muted">{t('verifyEmailHint')}</p>
      </div>
      <form onSubmit={submit} className="form">
        <div className="code-boxes">
          {code.map((d, i) => (
            <input
              key={i}
              ref={(el) => {
                refs.current[i] = el
              }}
              value={d}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' && !code[i] && i > 0) refs.current[i - 1]?.focus()
              }}
              inputMode="numeric"
              maxLength={1}
              aria-label={`${i + 1}`}
            />
          ))}
        </div>
        <button type="submit" className="btn-gradient">
          {t('verifyEmailBtn')} →
        </button>
      </form>
      <p className="muted small">{t('emailNotVerifiedNote')}</p>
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
