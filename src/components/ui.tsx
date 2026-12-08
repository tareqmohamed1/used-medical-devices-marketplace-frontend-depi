// Shared little UI helpers, in the ReCare style of the starter.
// Student-readable on purpose: no UI library, just small components.

import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'
import type { CityDto, GovernorateDto } from '../lib/types'

export const fmt = new Intl.NumberFormat('en-EG', {
  style: 'currency',
  currency: 'EGP',
  maximumFractionDigits: 0,
})

export function fmtDate(s?: string | null) {
  if (!s) return '—'
  return new Date(s).toLocaleString('en-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export function errText(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong.'
}

/** Coloured status pill (green = good, amber = waiting, red = bad). */
export function Status({ value }: { value: string }) {
  const good = ['Available', 'Verified', 'Completed', 'Fulfilled', 'Approved', 'Accepted', 'Settled', 'Resolved', 'Paid', 'Held']
  const bad = ['Rejected', 'Cancelled', 'Refunded', 'Suspended']
  const cls = good.includes(value) ? 'badge' : bad.includes(value) ? 'badge badge-red' : 'badge badge-amber'
  return <span className={cls}>{value}</span>
}

export function Loading({ text = 'Loading…' }: { text?: string }) {
  return (
    <p className="muted">
      <span className="spinner" aria-hidden="true" />
      {text}
    </p>
  )
}

export function ErrorBox({ error, onRetry }: { error: string | null; onRetry?: () => void }) {
  if (!error) return null
  return (
    <p className="error">
      {error}{' '}
      {onRetry && (
        <button type="button" className="link-btn" onClick={onRetry}>
          Retry
        </button>
      )}
    </p>
  )
}

/** Governorate + city dropdowns that load from the API (location comes
 *  from the user's profile on the backend, so these are the same lists). */
export function LocationSelects({
  governorateId,
  cityId,
  onChange,
}: {
  governorateId: number | ''
  cityId: number | ''
  onChange: (govId: number | '', cityId: number | '') => void
}) {
  const { t } = useLang()
  const [governorates, setGovernorates] = useState<GovernorateDto[]>([])
  const [cities, setCities] = useState<CityDto[]>([])

  useEffect(() => {
    api.governorates().then(setGovernorates).catch(() => undefined)
  }, [])
  useEffect(() => {
    if (governorateId === '') {
      setCities([])
      return
    }
    api.cities(governorateId).then(setCities).catch(() => undefined)
  }, [governorateId])

  return (
    <>
      <label>
        {t('governorate')}
        <select
          value={governorateId}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value), '')}
          required
        >
          <option value="">{t('chooseGovernorate')}</option>
          {governorates.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('city')}
        <select
          value={cityId}
          onChange={(e) => onChange(governorateId, e.target.value === '' ? '' : Number(e.target.value))}
          required
          disabled={governorateId === ''}
        >
          <option value="">{t('chooseCity')}</option>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}

/** Delivery timeline: Created → Collected → InTransit → DeliveryAttempt → Delivered → Accepted. */
export const DELIVERY_STEPS = ['Created', 'Collected', 'InTransit', 'DeliveryAttempt', 'Delivered', 'Accepted']

export function DeliveryTimeline({ status }: { status: string }) {
  const { t } = useLang()
  if (status === 'Rejected') {
    return <p className="error">{t('deliveryRejectedMsg')}</p>
  }
  const idx = DELIVERY_STEPS.indexOf(status)
  return (
    <ol className="timeline">
      {DELIVERY_STEPS.map((step, i) => (
        <li key={step} className={i <= idx ? 'done' : ''}>
          <span className="dot">{i <= idx ? '✓' : '○'}</span> {step}
        </li>
      ))}
    </ol>
  )
}

/** Predefined device names (the marketplace filter + Add Device
 *  dropdowns). The backend has no device-name list endpoint, so
 *  these are the fixed catalogue used by the Figma screens. */
export const PREDEFINED_DEVICE_NAMES = [
  'Oxygen concentrator',
  'Manual wheelchair',
  'Blood pressure monitor',
  'Walking frame',
  'Adjustable care bed',
  'Compressor nebulizer',
  'Portable suction unit',
  'Shower chair',
  'Adjustable crutches',
  'Walking aid',
]

export const PREDEFINED_BRANDS = [
  'Philips',
  'Karma',
  'Omron',
  'Drive',
  'Invacare',
  'Beurer',
  'Yuwell',
  'Generic',
]
