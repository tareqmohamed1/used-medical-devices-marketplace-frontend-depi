// Delivery tracking — GET /api/deliveries/order/{orderId} or
// GET /api/deliveries/donation/{donationRequestId}. There is no
// delivery-agent role: the admin updates the delivery manually, and
// the buyer/beneficiary just watches the timeline here.

import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { DeliveryTimeline, ErrorBox, Loading, Status, errText, fmtDate } from '../components/ui'
import type { DeliveryDto } from '../lib/types'
import { useLang } from '../lib/i18n'

export default function Deliveries({
  orderId,
  donationRequestId,
}: {
  orderId?: number
  donationRequestId?: number
}) {
  const [orderInput, setOrderInput] = useState(orderId ? String(orderId) : '')
  const [donationInput, setDonationInput] = useState(donationRequestId ? String(donationRequestId) : '')
  const [delivery, setDelivery] = useState<DeliveryDto | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t } = useLang()

  const loadByOrder = async (id: number) => {
    setLoading(true)
    setError(null)
    try {
      setDelivery(await api.getDeliveryByOrder(id))
    } catch (err) {
      setError(errText(err))
      setDelivery(null)
    } finally {
      setLoading(false)
    }
  }
  const loadByDonation = async (id: number) => {
    setLoading(true)
    setError(null)
    try {
      setDelivery(await api.getDeliveryByDonation(id))
    } catch (err) {
      setError(errText(err))
      setDelivery(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (orderId) loadByOrder(orderId)
    else if (donationRequestId) loadByDonation(donationRequestId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, donationRequestId])

  return (
    <section className="stack">
      <h2>{t('deliveriesTitle')}</h2>
      <div className="card">
        <form
          className="form-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (orderInput) loadByOrder(Number(orderInput))
          }}
        >
          <label>
            {t('orderNumber')}
            <input type="number" value={orderInput} onChange={(e) => setOrderInput(e.target.value)} />
          </label>
          <button type="submit">{t('trackOrderDelivery')}</button>
        </form>
        <form
          className="form-row"
          onSubmit={(e) => {
            e.preventDefault()
            if (donationInput) loadByDonation(Number(donationInput))
          }}
        >
          <label>
            {t('donationRequestNumber')}
            <input type="number" value={donationInput} onChange={(e) => setDonationInput(e.target.value)} />
          </label>
          <button type="submit">{t('trackDonationDelivery')}</button>
        </form>
      </div>
      {loading && <Loading />}
      <ErrorBox error={error} />
      {delivery && (
        <div className="card">
          <h3>
            Delivery #{delivery.id} — {delivery.deviceName ?? ''}
          </h3>
          <p>
            {t('status')}: <Status value={delivery.status} />
          </p>
          <DeliveryTimeline status={delivery.status} />
          <dl>
            <dt>{t('shippingProvider')}</dt>
            <dd>{delivery.shippingProvider ?? '—'}</dd>
            <dt>{t('trackingNumber')}</dt>
            <dd>{delivery.trackingNumber ?? '—'}</dd>
            <dt>{t('inspection')}</dt>
            <dd>{delivery.inspectionResult ?? '—'}</dd>
            {delivery.rejectionReason && (
              <>
                <dt>{t('rejectionReason')}</dt>
                <dd>{delivery.rejectionReason}</dd>
              </>
            )}
            <dt>{t('lastUpdate')}</dt>
            <dd>
              {fmtDate(delivery.updatedAt)}
              {delivery.updatedByAdminName ? ` by ${delivery.updatedByAdminName}` : ''}
            </dd>
          </dl>
          <p className="muted small">
            {t('inspectHint')}
          </p>
        </div>
      )}
    </section>
  )
}
