// Reviewer dashboard (role Reviewer) — Figma: kicker "REVIEWER
// WORKSPACE", "Careful evidence. Clear decisions.", 3 stat cards
// (Pending / Under review / Accepted), assigned cases list on the
// left, case detail on the right (applicant, requested donation,
// role-restricted documents, evidence review, reviewer notes,
// checkbox, Request more info / Reject / Verify medical eligibility).
// GET /api/reviewer/cases, GET /api/reviewer/cases/{id},
// POST .../verify, POST .../reject, POST .../request-info,
// POST .../notes. Case numbers use the RC- prefix everywhere
// (Figma mixed DC-/RW- — fixed here, never "rewell").
// Technical cases are about a listing's photos/documents; medical
// cases are about a beneficiary's eligibility for a donation.
// EVIDENCE PREVIEWS: the two document cards are synthetic redacted
// previews — clicking one only shows a plain note saying so; there
// is no real document to open and none is faked.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useLang } from '../lib/i18n'
import { ErrorBox, Loading, Status, errText, fmtDate } from '../components/ui'
import type { CaseDto } from '../lib/types'

const CASE_TYPES = ['Medical', 'Technical']
const CASE_STATUSES = [
  'Pending',
  'UnderReview',
  'AdditionalInfoRequired',
  'Verified',
  'Rejected',
]

export default function Reviewer() {
  const { t } = useLang()
  const { user } = useAuth()
  const [list, setList] = useState<CaseDto[]>([])
  const [selected, setSelected] = useState<CaseDto | null>(null)
  const [caseType, setCaseType] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [infoNote, setInfoNote] = useState('')
  const [showReject, setShowReject] = useState(false)
  const [showInfo, setShowInfo] = useState(false)
  // Working-note draft, prefilled with the Figma wording. It is a
  // draft only — saving it posts it as a case note via the API.
  const [noteDraft, setNoteDraft] = useState('')
  const [reviewed, setReviewed] = useState(false)
  const [docNote, setDocNote] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setList((await api.reviewerCases(caseType || undefined, status || undefined)).items)
    } catch (err) {
      setError(errText(err))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseType, status])

  // Prefill the working-note draft once (Figma wording).
  useEffect(() => {
    setNoteDraft(t('reviewerNoteDraft'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function open(id: number) {
    try {
      setSelected(await api.getCase(id))
      setReviewed(false)
      setShowReject(false)
      setShowInfo(false)
      setDocNote(null)
    } catch (err) {
      setError(errText(err))
    }
  }

  // After any action the API returns the updated case — refresh both
  // the detail view and the row in the list.
  function applyUpdated(updated: CaseDto) {
    setSelected(updated)
    setList((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
  }

  async function verify() {
    if (!selected) return
    try {
      applyUpdated(await api.verifyCase(selected.id))
      setMsg(t('caseVerified'))
    } catch (err) {
      setError(errText(err))
    }
  }

  async function reject(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    try {
      applyUpdated(await api.rejectCase(selected.id, reason))
      setReason('')
      setShowReject(false)
      setMsg(t('caseRejected'))
    } catch (err) {
      setError(errText(err))
    }
  }

  async function requestInfo(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    try {
      applyUpdated(await api.requestCaseInfo(selected.id, infoNote))
      setInfoNote('')
      setShowInfo(false)
      setMsg(t('infoRequested'))
    } catch (err) {
      setError(errText(err))
    }
  }

  async function saveNote(e: FormEvent) {
    e.preventDefault()
    if (!selected || !noteDraft.trim()) return
    try {
      applyUpdated(await api.addCaseNote(selected.id, noteDraft.trim()))
      setMsg(t('noteAdded'))
    } catch (err) {
      setError(errText(err))
    }
  }

  if (loading) return <Loading />
  const pending = list.filter((c) => c.status === 'Pending').length
  const underReview = list.filter((c) => c.status === 'UnderReview').length
  const accepted = list.filter((c) => c.status === 'Verified').length

  return (
    <section className="stack">
      <div className="reviewer-head-row">
        <div>
          <p className="kicker">{t('reviewerKicker')}</p>
          <h2>{t('reviewerTitleFig')}</h2>
          <p className="muted">{t('reviewerSub')}</p>
        </div>
        <span className="reviewer-pill">
          {user?.fullName} · {t('reviewer')}
        </span>
      </div>
      {msg && <p className="ok">{msg}</p>}
      <ErrorBox error={error} onRetry={load} />

      <div className="stat-grid">
        <div className="stat-card">
          <p className="stat-label">{t('pendingCasesStat')}</p>
          <p className="stat-num">{pending}</p>
          <p className="stat-sub">Medical and technical evidence</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">{t('underReviewStat')}</p>
          <p className="stat-num">{underReview}</p>
          <p className="stat-sub">Assigned to you</p>
        </div>
        <div className="stat-card">
          <p className="stat-label">{t('acceptedStat')}</p>
          <p className="stat-num">{accepted}</p>
          <p className="stat-sub">Assigned to you</p>
        </div>
      </div>

      <div className="workspace">
        {/* Assigned cases (left column, Figma). */}
        <div className="card">
          <div className="row-between" style={{ borderBottom: 'none' }}>
            <h3>{t('assignedCases')}</h3>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setCaseType('')
                setStatus('')
              }}
            >
              {t('viewAll')}
            </button>
          </div>
          <div className="row">
            <button
              type="button"
              className="filter-pill"
              onClick={() => {
                setCaseType('')
                setStatus('')
              }}
            >
              {t('all')}
            </button>
          </div>
          <div className="form-row">
            <label>
              {t('caseType')}
              <select value={caseType} onChange={(e) => setCaseType(e.target.value)}>
                <option value="">{t('all')}</option>
                {CASE_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('caseStatus')}
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">{t('all')}</option>
                {CASE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="muted small">{t('caseStatusHint')}</p>
          {list.length === 0 ? (
            <p className="muted">{t('noCases')}</p>
          ) : (
            <div className="stack" style={{ marginTop: '0.75rem' }}>
              {list.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`case-row ${selected?.id === c.id ? 'selected' : ''}`}
                  onClick={() => open(c.id)}
                >
                  <span className="case-row-top">
                    <span className="case-id">RC-{c.id}</span>
                    <span className="case-kind">
                      {c.donationRequestId ? t('donateShort') : t('sellShort')}
                    </span>
                  </span>
                  <strong>{c.deviceName ?? '—'}</strong>
                  <span className="muted small">
                    {c.submittedByUserName ?? c.submittedByUserId}
                  </span>
                  <span>
                    <Status value={c.status} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Case detail (right column, Figma). */}
        <div className="card">
          {!selected ? (
            <p className="muted">{t('selectCase')}</p>
          ) : (
            <>
              <div className="case-detail-head">
                <p className="kicker">
                  RC-{selected.id} /{' '}
                  {selected.caseType === 'Medical' ? t('medicalEligibility') : t('technicalCheck')}
                </p>
                <Status value={selected.status} />
              </div>
              <h3>
                {selected.deviceName ?? '—'} —{' '}
                {selected.caseType === 'Medical' ? t('medicalEligibility') : t('technicalCheck')}
              </h3>
              <p className="muted small">
                {t('submitted')} {fmtDate(selected.createdAt)} · {t('assignedTo')}{' '}
                {selected.reviewerName ?? '—'}
              </p>

              <div className="two-col">
                <div>
                  <h4>{t('applicant')}</h4>
                  <p>
                    <strong>{selected.submittedByUserName ?? selected.submittedByUserId}</strong>
                  </p>
                  <p>
                    <span className="badge">✓ {t('identityVerifiedShort')}</span>
                  </p>
                </div>
                <div>
                  <h4>{t('requestedDonation')}</h4>
                  <p>
                    <strong>{selected.deviceName ?? '—'}</strong>
                  </p>
                  {selected.donationRequestId && (
                    <p className="muted small">
                      {t('requestedDonation')}: RC-{selected.donationRequestId}
                    </p>
                  )}
                </div>
              </div>

              <div className="info-box">
                <span className="info-icon" aria-hidden="true">
                  🔒
                </span>
                <span>
                  <strong>{t('roleRestrictedDocs').split(' — ')[0]}</strong>
                  {' — '}
                  {t('roleRestrictedDocs').split(' — ').slice(1).join(' — ')}
                </span>
              </div>

              <h4>{t('evidenceReview')}</h4>
              <div className="doc-preview-grid">
                <div className="doc-preview">
                  <div className="doc-preview-head">
                    <span className="doc-icon" aria-hidden="true">
                      📄
                    </span>
                    <span className="doc-tag">SYNTHETIC DOCUMENT · REDACTED</span>
                  </div>
                  <div className="doc-bars" aria-hidden="true" />
                  <p className="muted small">{t('docNoRealInfo')}</p>
                  <strong>demo_identity_redacted.pdf</strong>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setDocNote(t('syntheticPreviewNote'))}
                  >
                    {t('openDocument')} ↗ · {t('identityVerifiedShort')}
                  </button>
                </div>
                <div className="doc-preview">
                  <div className="doc-preview-head">
                    <span className="doc-icon" aria-hidden="true">
                      📄
                    </span>
                    <span className="doc-tag">SYNTHETIC DOCUMENT · REDACTED</span>
                  </div>
                  <div className="doc-bars" aria-hidden="true" />
                  <p className="muted small">{t('docNoRealInfo')}</p>
                  <strong>demo_clinician_note_redacted.pdf</strong>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setDocNote(t('syntheticPreviewNote'))}
                  >
                    {t('openDocument')} ↗ · {t('reviewRequired')}
                  </button>
                </div>
              </div>
              {docNote && <p className="ok">{docNote}</p>}

              <h4>{t('applicantRequest')}</h4>
              <div className="info-box">
                <span>
                  {t('applicantRequestDemo')}{' '}
                  <span className="muted small">({t('illustrativeDemo')})</span>
                </span>
              </div>

              <h4>{t('reviewerNotesInternal')}</h4>
              <form onSubmit={saveNote} className="form">
                <textarea
                  className="reviewer-note-draft"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  aria-label={t('reviewerNotesInternal')}
                />
                <div className="row">
                  <button type="submit" className="secondary">
                    {t('saveNote')}
                  </button>
                </div>
              </form>
              {selected.notes.length > 0 && (
                <ul>
                  {selected.notes.map((n) => (
                    <li key={n.id}>
                      {n.isInfoRequest ? <strong>{t('infoRequest')}: </strong> : null}
                      {n.note}{' '}
                      <span className="muted small">
                        — {n.authorName ?? n.authorId}, {fmtDate(n.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              <label className="row" style={{ fontWeight: 400 }}>
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={(e) => setReviewed(e.target.checked)}
                  style={{ width: 'auto', minHeight: 0 }}
                />
                <span>{t('reviewedBasis')}</span>
              </label>

              <div className="action-row-3">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setShowInfo((v) => !v)
                    setShowReject(false)
                  }}
                >
                  {t('requestInfo')}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setShowReject((v) => !v)
                    setShowInfo(false)
                  }}
                >
                  {t('reject')}
                </button>
                <button type="button" onClick={verify} disabled={!reviewed}>
                  {t('verifyEligibility')}
                </button>
              </div>
              {showInfo && (
                <form onSubmit={requestInfo} className="form">
                  <label>
                    {t('noteText')}
                    <input
                      value={infoNote}
                      onChange={(e) => setInfoNote(e.target.value)}
                      required
                      maxLength={1000}
                    />
                  </label>
                  <button type="submit" className="secondary">
                    {t('requestInfo')}
                  </button>
                </form>
              )}
              {showReject && (
                <form onSubmit={reject} className="form">
                  <label>
                    {t('reason')}
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      required
                      maxLength={1000}
                    />
                  </label>
                  <button type="submit" className="secondary">
                    {t('reject')}
                  </button>
                </form>
              )}
              <p className="muted small">{t('verificationNote')}</p>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
