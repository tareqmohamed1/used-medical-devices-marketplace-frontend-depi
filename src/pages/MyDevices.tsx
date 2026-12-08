// My devices — GET /api/devices/mine. Draft/Rejected listings can be
// edited and (re)submitted for review; anything else is read-only here.

import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { ErrorBox, Loading, Status, errText, fmt } from '../components/ui'
import type { DeviceDto } from '../lib/types'
import { DeviceForm } from './AddDevice'
import { useLang } from '../lib/i18n'

export default function MyDevices() {
  const [devices, setDevices] = useState<DeviceDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<DeviceDto | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const { t } = useLang()

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setDevices((await api.myDevices()).items)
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

  async function submitForReview(d: DeviceDto) {
    setError(null)
    try {
      const updated = await api.submitDeviceForReview(d.id)
      setDevices((prev) => prev.map((x) => (x.id === d.id ? updated : x)))
      setMsg(`“${d.name}” — ${t('submittedForReview')} (${updated.status}).`)
    } catch (err) {
      setError(errText(err))
    }
  }

  if (loading) return <Loading />
  return (
    <section className="stack">
      <h2>{t('myDevicesTitle')}</h2>
      {msg && <p className="ok">{msg}</p>}
      <ErrorBox error={error} onRetry={load} />
      {editing && (
        <div className="card">
          <h3>{t('edit')} “{editing.name}”</h3>
          <DeviceForm
            initial={editing}
            onSaved={(d) => {
              setDevices((prev) => prev.map((x) => (x.id === d.id ? d : x)))
              setEditing(null)
              setMsg(t('listingUpdated'))
            }}
          />
          <button type="button" className="secondary" onClick={() => setEditing(null)}>
            Cancel
          </button>
        </div>
      )}
      {devices.length === 0 ? (
        <p className="muted">{t('myDevicesEmpty')}</p>
      ) : (
        <div className="grid">
          {devices.map((d) => (
            <article key={d.id} className="card device-card">
              <div className="device-media">
                {d.mediaUrls?.[0] ? (
                  <img src={d.mediaUrls[0]} alt={d.name} loading="lazy" />
                ) : (
                  <span className="device-media-placeholder" aria-hidden="true">
                    {d.name.charAt(0)}
                  </span>
                )}
                <span className={`badge ${d.listingType === 'Donation' ? 'badge-donation' : ''}`}>
                  {d.listingType === 'Donation' ? t('donation') : t('forSale')}
                </span>
              </div>
              <div className="device-body">
              <div className="device-top">
                <h3>{d.name}</h3>
                <Status value={d.status} />
              </div>
              <p className="muted">
                {d.brand} · {d.model} · {d.yearOfPurchase}
              </p>
              <p className="price">
                {d.listingType === 'Donation' ? t('freeDonation') : fmt.format(d.listingPrice)}
              </p>
              {d.hasVerifiedBadge && <p className="badge">{t('verifiedDevice')}</p>}
              {d.rejectionReason && (
                <p className="error">{t('rejectedReason')} {d.rejectionReason}</p>
              )}
              <div className="row">
                {(d.status === 'Draft' || d.status === 'Rejected') && (
                  <>
                    <button type="button" onClick={() => setEditing(d)}>
                      {t('edit')}
                    </button>
                    <button type="button" onClick={() => submitForReview(d)}>
                      {t('submitForReview')}
                    </button>
                  </>
                )}
              </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
