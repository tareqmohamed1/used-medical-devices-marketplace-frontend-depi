// Disputes — POST /api/disputes (buyer or seller of an order),
// GET /api/disputes/mine, GET /api/disputes/{id}, and add evidence
// (POST /api/disputes/{id}/evidence). Flow is simplified in the
// backend: Open → Resolved only; the admin resolves it (see Admin).

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { ErrorBox, Loading, Status, errText, fmtDate } from '../components/ui'
import type { DisputeDto } from '../lib/types'
import { useLang } from '../lib/i18n'

const TYPES = ['Damaged device', 'Not as described', 'Late delivery', 'Wrong device', 'Other']

export default function Disputes({ orderId }: { orderId?: number }) {
  const [list, setList] = useState<DisputeDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [selected, setSelected] = useState<DisputeDto | null>(null)
  const [orderInput, setOrderInput] = useState(orderId ? String(orderId) : '')
  const [type, setType] = useState(TYPES[0])
  const [description, setDescription] = useState('')
  const [evidenceUrl, setEvidenceUrl] = useState('')
  const [evidenceNote, setEvidenceNote] = useState('')
  const [newEvidenceUrl, setNewEvidenceUrl] = useState('')
  const [newEvidenceNote, setNewEvidenceNote] = useState('')
  const { t } = useLang()

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setList((await api.myDisputes()).items)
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

  async function create(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      const d = await api.createDispute({
        orderId: Number(orderInput),
        disputeType: type,
        description,
        evidenceFileUrl: evidenceUrl || undefined,
        evidenceNote: evidenceNote || undefined,
      })
      setList((prev) => [d, ...prev])
      setSelected(d)
      setMsg(`Dispute #${d.id} ${t('disputeOpened')}`)
    } catch (err) {
      setError(errText(err))
    }
  }

  async function addEvidence(e: FormEvent) {
    e.preventDefault()
    if (!selected) return
    setError(null)
    try {
      const d = await api.addDisputeEvidence(selected.id, newEvidenceUrl || undefined, newEvidenceNote || undefined)
      setSelected(d)
      setList((prev) => prev.map((x) => (x.id === d.id ? d : x)))
      setNewEvidenceUrl('')
      setNewEvidenceNote('')
    } catch (err) {
      setError(errText(err))
    }
  }

  if (loading) return <Loading />
  return (
    <section className="stack">
      <h2>{t('disputesTitle')}</h2>
      {msg && <p className="ok">{msg}</p>}
      <ErrorBox error={error} onRetry={load} />
      <div className="card">
        <h3>{t('openDisputeTitle')}</h3>
        <form onSubmit={create} className="form">
          <label>
            {t('orderNumber')}
            <input type="number" value={orderInput} onChange={(e) => setOrderInput(e.target.value)} required min={1} />
          </label>
          <label>
            {t('type')}
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            {t('whatHappened')}
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={2000} rows={3} />
          </label>
          <label>
            {t('evidenceUrl')}
            <input value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} placeholder="https://…" />
          </label>
          <label>
            {t('evidenceNote')}
            <input value={evidenceNote} onChange={(e) => setEvidenceNote(e.target.value)} />
          </label>
          <button type="submit">{t('openDispute')}</button>
        </form>
      </div>
      <div className="card">
        <h3>{t('myDisputes')}</h3>
        {list.length === 0 ? (
          <p className="muted">{t('noDisputes')}</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Order</th>
                <th>Type</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id}>
                  <td>{d.id}</td>
                  <td>{d.orderId ?? '—'}</td>
                  <td>{d.disputeType}</td>
                  <td>
                    <Status value={d.status} />
                  </td>
                  <td>
                    <button type="button" className="link-btn" onClick={() => setSelected(d)}>
                      Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {selected && (
        <div className="card">
          <h3>
            Dispute #{selected.id} — {selected.disputeType}
          </h3>
          <p>{selected.description}</p>
          <p className="muted small">
            {t('openedBy')} {selected.openedByUserName} · {fmtDate(selected.createdAt)}
            {selected.resolutionNote ? ` · ${t('resolved')} ${selected.resolutionNote} (${selected.resolutionAction})` : ''}
          </p>
          <h4>{t('evidence')}</h4>
          {selected.evidence.length === 0 ? (
            <p className="muted">{t('noEvidence')}</p>
          ) : (
            <ul>
              {selected.evidence.map((ev) => (
                <li key={ev.id}>
                  {ev.fileUrl ? <a href={ev.fileUrl} target="_blank" rel="noreferrer">{ev.fileUrl}</a> : ''}{' '}
                  {ev.note ?? ''} <span className="muted small">— {ev.uploadedByName}, {fmtDate(ev.uploadedAt)}</span>
                </li>
              ))}
            </ul>
          )}
          {selected.status === 'Open' && (
            <form onSubmit={addEvidence} className="form">
              <label>
                {t('addEvidenceUrl')}
                <input value={newEvidenceUrl} onChange={(e) => setNewEvidenceUrl(e.target.value)} placeholder="https://…" />
              </label>
              <label>
                {t('note')}
                <input value={newEvidenceNote} onChange={(e) => setNewEvidenceNote(e.target.value)} />
              </label>
              <button type="submit">{t('addEvidence')}</button>
            </form>
          )}
        </div>
      )}
    </section>
  )
}
