// Admin dashboard (role Admin) — Figma: dark-green left sidebar
// (Overview / Orders / All Customer Profiles / All Reviewers / Audit
// logs), kicker "ADMINISTRATOR WORKSPACE", "Platform users &
// reviewers.", 4 stat cards, Customer profiles table, Recent audit
// trail table, Reviewer Management table + Add Reviewer form.
// Extra tabs (Listings, Donations, Deliveries, Disputes, Identity,
// Payments, Reports, Settings, Shipping) cover the API surface the
// Figma lacks. All data comes from the real API.
// APPROVAL RULE: a listing can only be approved when PendingCheck
// and its latest technical case is Verified; donations need identity
// + medical Verified before approval.
// ADD ADMIN / ADD REVIEWER — HONEST LIMITATION: the backend has NO
// endpoint to create a user with a role (AdminController has no
// POST /api/admin/users; AuthController.Register always creates a
// plain User). The forms are shown (Figma Reviewers Management) but
// submitting them shows this plainly and creates nothing — no fake
// success, no mock data. The backend needs POST /api/admin/users
// { fullName, email, phone, password, governorateId, cityId, role }.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { useLang } from '../lib/i18n'
import { ErrorBox, Loading, Status, errText, fmt, fmtDate } from '../components/ui'
import type {
  AdminDashboardDto,
  AuditLogDto,
  DeliveryDto,
  DeviceDto,
  DisputeDto,
  DonationRequestDto,
  GovernorateDto,
  IdentityVerificationDto,
  PaymentDto,
  RefundDto,
  ReportResultDto,
  ShippingFeeDto,
  SystemSettingDto,
  UserDto,
} from '../lib/types'

type Tab =
  | 'overview'
  | 'orders'
  | 'listings'
  | 'donations'
  | 'deliveries'
  | 'disputes'
  | 'users'
  | 'reviewers'
  | 'identity'
  | 'payments'
  | 'reports'
  | 'audit'
  | 'settings'
  | 'shipping'

const DELIVERY_STATUSES = [
  'Created',
  'Collected',
  'InTransit',
  'DeliveryAttempt',
  'Delivered',
  'Accepted',
  'Rejected',
]

const ORDER_STATUSES = [
  'Created',
  'PaymentPending',
  'Paid',
  'Confirmed',
  'Reserved',
  'Shipped',
  'DeliveryAttempt',
  'Accepted',
  'Completed',
  'Settled',
  'Rejected',
  'Disputed',
  'Resolved',
  'Refunded',
  'Cancelled',
]

// Sidebar items (Figma) + the extra API tabs below them.
const SIDEBAR_TABS: { key: Tab; labelKey: string }[] = [
  { key: 'overview', labelKey: 'overview' },
  { key: 'orders', labelKey: 'adminOrders' },
  { key: 'users', labelKey: 'allCustomerProfiles' },
  { key: 'reviewers', labelKey: 'allReviewers' },
  { key: 'audit', labelKey: 'auditLogs' },
]
const EXTRA_TABS: { key: Tab; labelKey: string }[] = [
  { key: 'listings', labelKey: 'tabListings' },
  { key: 'donations', labelKey: 'tabDonations' },
  { key: 'deliveries', labelKey: 'tabDeliveries' },
  { key: 'disputes', labelKey: 'tabDisputes' },
  { key: 'identity', labelKey: 'tabIdentity' },
  { key: 'payments', labelKey: 'tabPayments' },
  { key: 'reports', labelKey: 'tabReports' },
  { key: 'settings', labelKey: 'tabSettings' },
  { key: 'shipping', labelKey: 'tabShipping' },
]

export default function Admin() {
  const { t } = useLang()
  const [tab, setTab] = useState<Tab>('overview')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const [dashboard, setDashboard] = useState<AdminDashboardDto | null>(null)
  const [orders, setOrders] = useState<import('../lib/types').OrderDto[]>([])
  const [listings, setListings] = useState<DeviceDto[]>([])
  const [donations, setDonations] = useState<DonationRequestDto[]>([])
  const [deliveries, setDeliveries] = useState<DeliveryDto[]>([])
  const [disputes, setDisputes] = useState<DisputeDto[]>([])
  const [users, setUsers] = useState<UserDto[]>([])
  const [identity, setIdentity] = useState<IdentityVerificationDto[]>([])
  const [payments, setPayments] = useState<PaymentDto[]>([])
  const [refunds, setRefunds] = useState<RefundDto[]>([])
  const [audit, setAudit] = useState<AuditLogDto[]>([])
  const [settings, setSettings] = useState<SystemSettingDto[]>([])
  const [shipping, setShipping] = useState<ShippingFeeDto[]>([])
  const [governorates, setGovernorates] = useState<GovernorateDto[]>([])

  const [report, setReport] = useState<ReportResultDto | null>(null)
  const [reportListingType, setReportListingType] = useState('')
  const [reportOrderStatus, setReportOrderStatus] = useState('')

  const [listingReason, setListingReason] = useState('')
  const [donationReason, setDonationReason] = useState('')
  const [identityNotes, setIdentityNotes] = useState('')

  const [editingDelivery, setEditingDelivery] = useState<DeliveryDto | null>(null)
  const [delStatus, setDelStatus] = useState(DELIVERY_STATUSES[0])
  const [delTracking, setDelTracking] = useState('')
  const [delProvider, setDelProvider] = useState('')
  const [delNote, setDelNote] = useState('')

  const [resolving, setResolving] = useState<DisputeDto | null>(null)
  const [resolveNote, setResolveNote] = useState('')
  const [resolveAction, setResolveAction] = useState('')
  const [refundAmount, setRefundAmount] = useState('')

  const [editingKey, setEditingKey] = useState('')
  const [newValue, setNewValue] = useState('')

  const [fromGov, setFromGov] = useState('')
  const [toGov, setToGov] = useState('')
  const [fee, setFee] = useState('')

  // Add Reviewer / Add Admin form state (see file header: no backend
  // endpoint exists yet, so these forms explain that on submit).
  const [teamName, setTeamName] = useState('')
  const [teamPhone, setTeamPhone] = useState('')
  const [teamEmail, setTeamEmail] = useState('')
  const [teamGov, setTeamGov] = useState('')
  const [teamRole, setTeamRole] = useState<'Reviewer' | 'Admin'>('Reviewer')
  const [teamMsg, setTeamMsg] = useState<string | null>(null)
  const [teamSubmitted, setTeamSubmitted] = useState(false)
  const [deleteNote, setDeleteNote] = useState<string | null>(null)

  // Overview filter row: the dropdowns/inputs below set the draft
  // values; "Apply filters" copies them into the applied filters
  // that actually filter the Customer profiles card.
  const [filterRole, setFilterRole] = useState('')
  const [filterVerif, setFilterVerif] = useState('')
  const [filterSearch, setFilterSearch] = useState('')
  const [appliedRole, setAppliedRole] = useState('')
  const [appliedVerif, setAppliedVerif] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')

  const reviewers = users.filter((u) => u.roles.includes('Reviewer'))
  const activeReviewers = reviewers.filter((u) => !u.isSuspended).length
  const suspendedCount = users.filter((u) => u.isSuspended).length

  const loadTab = async (current: Tab) => {
    setLoading(true)
    setError(null)
    try {
      switch (current) {
        case 'overview': {
          const [d, u] = await Promise.all([api.adminDashboard(), api.adminUsers()])
          setDashboard(d)
          setUsers(u.items)
          break
        }
        case 'orders':
          setOrders((await api.adminOrders()).items)
          break
        case 'listings':
          setListings((await api.adminListings()).items)
          break
        case 'donations':
          setDonations((await api.adminDonations()).items)
          break
        case 'deliveries':
          setDeliveries((await api.adminDeliveries()).items)
          break
        case 'disputes':
          setDisputes((await api.adminDisputes()).items)
          break
        case 'users':
          setUsers((await api.adminUsers()).items)
          break
        case 'reviewers':
          setUsers((await api.adminUsers()).items)
          setGovernorates(await api.governorates())
          break
        case 'identity':
          setIdentity((await api.adminIdentityVerifications()).items)
          break
        case 'payments':
          setPayments((await api.adminPayments()).items)
          setRefunds((await api.adminRefunds()).items)
          break
        case 'reports':
          break
        case 'audit':
          setAudit(await api.adminAuditLog())
          break
        case 'settings':
          setSettings(await api.adminSettings())
          break
        case 'shipping':
          setShipping((await api.shippingFees()).items)
          setGovernorates(await api.governorates())
          break
      }
    } catch (err) {
      setError(errText(err))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    loadTab(tab)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  const refresh = () => loadTab(tab)

  async function approveListing(id: number) {
    try {
      await api.approveListing(id)
      setMsg(t('listingApproved'))
      refresh()
    } catch (err) {
      setError(errText(err))
    }
  }
  async function rejectListing(id: number) {
    try {
      await api.rejectListing(id, listingReason)
      setListingReason('')
      setMsg(t('listingRejected'))
      refresh()
    } catch (err) {
      setError(errText(err))
    }
  }

  async function approveDonation(id: number) {
    try {
      await api.approveDonation(id)
      setMsg(t('donationApproved'))
      refresh()
    } catch (err) {
      setError(errText(err))
    }
  }
  async function rejectDonation(id: number) {
    try {
      await api.rejectDonation(id, donationReason)
      setDonationReason('')
      setMsg(t('donationRejected'))
      refresh()
    } catch (err) {
      setError(errText(err))
    }
  }
  async function fulfillDonation(id: number) {
    try {
      await api.fulfillDonation(id)
      setMsg(t('donationFulfilled'))
      refresh()
    } catch (err) {
      setError(errText(err))
    }
  }

  function startEditDelivery(d: DeliveryDto) {
    setEditingDelivery(d)
    setDelStatus(d.status)
    setDelTracking(d.trackingNumber ?? '')
    setDelProvider(d.shippingProvider ?? '')
    setDelNote('')
  }
  async function saveDelivery(e: FormEvent) {
    e.preventDefault()
    if (!editingDelivery) return
    try {
      await api.updateDelivery(editingDelivery.id, {
        status: delStatus,
        trackingNumber: delTracking || undefined,
        shippingProvider: delProvider || undefined,
        note: delNote || undefined,
      })
      setEditingDelivery(null)
      setMsg(t('deliveryUpdated'))
      refresh()
    } catch (err) {
      setError(errText(err))
    }
  }

  async function resolve(e: FormEvent) {
    e.preventDefault()
    if (!resolving) return
    try {
      await api.resolveDispute(
        resolving.id,
        resolveNote,
        resolveAction,
        refundAmount === '' ? undefined : Number(refundAmount),
      )
      setResolving(null)
      setResolveNote('')
      setResolveAction('')
      setRefundAmount('')
      setMsg(t('disputeResolved'))
      refresh()
    } catch (err) {
      setError(errText(err))
    }
  }

  async function suspend(id: number, suspendIt: boolean) {
    try {
      const updated = suspendIt ? await api.suspendUser(id) : await api.unsuspendUser(id)
      setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)))
      setMsg(suspendIt ? t('userSuspended') : t('userUnsuspended'))
    } catch (err) {
      setError(errText(err))
    }
  }

  async function verifyIdentity(id: number, approve: boolean) {
    try {
      const updated = await api.verifyIdentity(id, approve, identityNotes || undefined)
      setIdentity((prev) => prev.map((v) => (v.id === id ? updated : v)))
      setIdentityNotes('')
      setMsg(approve ? t('identityVerified') : t('identityRejected'))
    } catch (err) {
      setError(errText(err))
    }
  }

  async function showReport(e: FormEvent) {
    e.preventDefault()
    try {
      setReport(
        await api.adminReports({
          listingType: reportListingType || undefined,
          orderStatus: reportOrderStatus || undefined,
        }),
      )
    } catch (err) {
      setError(errText(err))
    }
  }

  async function saveSetting(e: FormEvent) {
    e.preventDefault()
    if (!editingKey) return
    try {
      const updated = await api.updateAdminSetting(editingKey, newValue)
      setSettings((prev) => prev.map((s) => (s.key === updated.key ? updated : s)))
      setEditingKey('')
      setMsg(t('settingSaved'))
    } catch (err) {
      setError(errText(err))
    }
  }

  async function addFee(e: FormEvent) {
    e.preventDefault()
    try {
      const created = await api.createShippingFee(Number(fromGov), Number(toGov), Number(fee))
      setShipping((prev) => [...prev, created])
      setFee('')
      setMsg(t('feeAdded'))
    } catch (err) {
      setError(errText(err))
    }
  }
  async function deleteFee(id: number) {
    try {
      await api.deleteShippingFee(id)
      setShipping((prev) => prev.filter((f) => f.id !== id))
    } catch (err) {
      setError(errText(err))
    }
  }

  // Add Reviewer / Add Admin: no backend endpoint exists (see header),
  // so this only explains that — it never pretends to create anyone.
  function submitTeam(e: FormEvent) {
    e.preventDefault()
    setTeamSubmitted(true)
    setTeamMsg(t('addTeamNote'))
  }

  // The overview filter row filters the real users from the API.
  const filteredUsers = users.filter((u) => {
    if (appliedRole && !u.roles.includes(appliedRole)) return false
    if (appliedVerif === 'Pending' && !/pending/i.test(u.verificationStatus)) return false
    if (appliedVerif === 'Verified' && !/^verified$/i.test(u.verificationStatus)) return false
    if (appliedVerif === 'Unverified' && !/unverified|not verified/i.test(u.verificationStatus)) return false
    if (appliedSearch) {
      const q = appliedSearch.trim().toLowerCase()
      if (
        !u.fullName.toLowerCase().includes(q) &&
        !`usr-${u.id}`.includes(q) &&
        !String(u.id).includes(q)
      )
        return false
    }
    return true
  })
  const allRoles = [...new Set(users.flatMap((u) => u.roles))]

  function verificationPillClass(v: string): string {
    if (/^verified$/i.test(v)) return 'verified'
    if (/pending/i.test(v)) return 'pending'
    return 'unverified'
  }

  function userActionCell(u: UserDto) {
    return (
      <>
        <button
          type="button"
          className="link-btn delete-link"
          onClick={() => setDeleteNote(t('noDeleteEndpoint'))}
        >
          {t('deleteAccount')} →
        </button>{' '}
        {u.isSuspended ? (
          <button type="button" className="link-btn" onClick={() => suspend(u.id, false)}>
            {t('unsuspend')}
          </button>
        ) : (
          <button type="button" className="link-btn" onClick={() => suspend(u.id, true)}>
            {t('suspend')}
          </button>
        )}
      </>
    )
  }

  return (
    <section className="stack">
      {tab === 'users' || tab === 'reviewers' || tab === 'audit' ? (
        <div className="admin-page-head">
          <div>
            <h2>
              {tab === 'users'
                ? t('customerProfilesMgmt')
                : tab === 'reviewers'
                  ? t('reviewersMgmt')
                  : t('auditLogsTitle')}
            </h2>
          </div>
          <span className="reviewer-pill">{t('administrator')} ⌄</span>
        </div>
      ) : (
        <div>
          <p className="kicker">{t('adminKicker')}</p>
          <h2>{t('adminTitleFig')}</h2>
          <p className="muted">{t('adminSub')}</p>
        </div>
      )}
      {msg && <p className="ok">{msg}</p>}
      <ErrorBox error={error} onRetry={refresh} />

      <div className="admin-layout">
        {/* Figma admin sidebar. */}
        <aside className="admin-sidebar" aria-label={t('adminTitle')}>
          <p className="admin-side-label">{t('adminWorkspaceLabel')}</p>
          <p className="side-logo">{t('appName')}</p>
          {SIDEBAR_TABS.map((tb) => (
            <button
              key={tb.key}
              type="button"
              className={tab === tb.key ? 'active' : ''}
              onClick={() => setTab(tb.key)}
            >
              {t(tb.labelKey as never)}
            </button>
          ))}
          <div className="role-card">
            <span className="role-icon" aria-hidden="true">
              🛡
            </span>
            <span>{t('roleRestrictedCard')}</span>
          </div>
        </aside>

        <div className="stack">
          {/* Extra API tabs (beyond the Figma sidebar). */}
          <div className="tabs" role="tablist">
            {EXTRA_TABS.map((tb) => (
              <button
                key={tb.key}
                type="button"
                className={tab === tb.key ? 'active' : ''}
                onClick={() => setTab(tb.key)}
              >
                {t(tb.labelKey as never)}
              </button>
            ))}
          </div>

          {loading && <Loading />}

          {!loading && tab === 'overview' && dashboard && (
            <>
              <div className="stat-grid stat-4">
                <div className="stat-card">
                  <p className="stat-label">{t('totalRegistered')}</p>
                  <p className="stat-num">{dashboard.totalUsers}</p>
                  <p className="stat-sub">Buyers, sellers, donors &amp; beneficiaries</p>
                </div>
                <div className="stat-card">
                  <p className="stat-label">{t('activeReviewers')}</p>
                  <p className="stat-num">{activeReviewers}</p>
                  <p className="stat-sub">Medical &amp; technical cases assigned</p>
                </div>
                <div className="stat-card">
                  <p className="stat-label">{t('pendingDocs')}</p>
                  <p className="stat-num">{dashboard.pendingCases + dashboard.pendingRequests}</p>
                  <p className="stat-sub">Verification documents require review</p>
                </div>
                <div className="stat-card">
                  <p className="stat-label">{t('suspensions')}</p>
                  <p className="stat-num">{suspendedCount}</p>
                  <p className="stat-sub">Accounts currently restricted</p>
                </div>
              </div>

              {/* Filter row (Figma) — actually filters the users below. */}
              <form
                className="admin-filter-row"
                onSubmit={(e) => {
                  e.preventDefault()
                  setAppliedRole(filterRole)
                  setAppliedVerif(filterVerif)
                  setAppliedSearch(filterSearch)
                }}
              >
                <label>
                  {t('roleType')}
                  <select value={filterRole} onChange={(e) => setFilterRole(e.target.value)}>
                    <option value="">{t('allRoles')}</option>
                    {allRoles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('verificationStatus')}
                  <select value={filterVerif} onChange={(e) => setFilterVerif(e.target.value)}>
                    <option value="">{t('all')}</option>
                    <option value="Pending">{t('pendingDocs')}</option>
                    <option value="Verified">{t('verified')}</option>
                    <option value="Unverified">{t('unverified')}</option>
                  </select>
                </label>
                <label>
                  {t('searchUser')}
                  <input
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    placeholder={t('searchUser')}
                  />
                </label>
                <button type="submit">{t('applyFilters')}</button>
              </form>

              {/* Customer profiles (Figma) — real users from the API. */}
              <div className="card">
                <h3>{t('customerProfiles')}</h3>
                <p className="muted small">{t('customerProfilesHint')}</p>
                {filteredUsers.length === 0 ? (
                  <p className="muted">{t('noResults')}</p>
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t('userCol')} / {t('referenceCol')}</th>
                        <th>{t('rolesTypeCol')}</th>
                        <th>{t('verificationCol')}</th>
                        <th>{t('accountStatusCol')}</th>
                        <th>{t('actionCol')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            {u.fullName}
                            <br />
                            <span className="muted small">
                              USR-{u.id} · {u.governorateName ?? '—'}
                            </span>
                          </td>
                          <td>{u.roles.join(', ')}</td>
                          <td>
                            <span className={`verification-pill ${verificationPillClass(u.verificationStatus)}`}>
                              {u.verificationStatus}
                            </span>
                          </td>
                          <td>{u.isSuspended ? t('suspended') : t('active')}</td>
                          <td>{userActionCell(u)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {deleteNote && <p className="error">{deleteNote}</p>}
                <p>
                  <button type="button" className="link-btn" onClick={() => setTab('users')}>
                    {t('viewAllCustomers')} →
                  </button>
                </p>
              </div>

              {/* Recent audit trail (Figma) — real audit logs from the API. */}
              <div className="card">
                <h3>{t('recentAuditTrail')}</h3>
                {dashboard.recentAuditLogs.length === 0 ? (
                  <p className="muted">{t('noResults')}</p>
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t('actor')}</th>
                        <th>{t('auditAction')}</th>
                        <th>{t('entity')}</th>
                        <th>
                          {t('from')} → {t('to')}
                        </th>
                        <th>{t('date')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.recentAuditLogs.map((a) => (
                        <tr key={a.id}>
                          <td>{a.actorUserName ?? a.actorUserId}</td>
                          <td>{a.action}</td>
                          <td>
                            {a.entityType} RC-{a.entityId}
                          </td>
                          <td>
                            {a.previousStatus ?? '—'} → {a.newStatus ?? '—'}
                          </td>
                          <td>{fmtDate(a.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p>
                  <button type="button" className="link-btn" onClick={() => setTab('audit')}>
                    {t('viewCompleteAudit')} →
                  </button>
                </p>
              </div>

              {/* Reviewer Management (Figma). */}
              <div className="card">
                <div className="row-between" style={{ borderBottom: 'none' }}>
                  <h3>{t('reviewerManagement')}</h3>
                  <button
                    type="button"
                    className="admin-add-btn"
                    onClick={() => setTab('reviewers')}
                  >
                    {t('addNewReviewer')}
                  </button>
                </div>
                {reviewers.length === 0 ? (
                  <p className="muted">{t('noResults')}</p>
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t('reviewer')}</th>
                        <th>{t('assignedWorkload')}</th>
                        <th>{t('performance')}</th>
                        <th>{t('accountStatusCol')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reviewers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            REV-{u.id} · {u.fullName}
                            <br />
                            <span className="muted small">{u.governorateName ?? '—'}</span>
                          </td>
                          <td>—</td>
                          <td>
                            {t('resolvedCases')}: {u.completedTransactions} {t('cases')}
                          </td>
                          <td>{u.isSuspended ? t('suspended') : t('active')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p className="muted small">{t('noActiveCaseCount')}</p>
                <p>
                  <button type="button" className="link-btn" onClick={() => setTab('reviewers')}>
                    {t('viewAllReviewers')} →
                  </button>
                </p>
              </div>
            </>
          )}

          {!loading && tab === 'orders' && (
            <div className="card">
              <h3>{t('adminOrders')}</h3>
              {orders.length === 0 ? (
                <p className="muted">{t('noOrders')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('device')}</th>
                      <th>{t('seller')}</th>
                      <th>{t('total')}</th>
                      <th>{t('status')}</th>
                      <th>{t('date')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td>RC-{o.id}</td>
                        <td>{o.deviceName}</td>
                        <td>{o.sellerName ?? o.sellerId}</td>
                        <td>{fmt.format(o.totalAmount)}</td>
                        <td>
                          <Status value={o.orderStatus} />
                        </td>
                        <td>{fmtDate(o.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {!loading && tab === 'listings' && (
            <div className="card">
              <h3>{t('tabListings')}</h3>
              <p className="muted small">{t('adminHint')}</p>
              <label>
                {t('reason')}
                <input
                  value={listingReason}
                  onChange={(e) => setListingReason(e.target.value)}
                  placeholder={t('rejectedReason')}
                />
              </label>
              {listings.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('deviceName')}</th>
                      <th>{t('seller')}</th>
                      <th>{t('price')}</th>
                      <th>{t('status')}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {listings.map((d) => (
                      <tr key={d.id}>
                        <td>{d.id}</td>
                        <td>{d.name}</td>
                        <td>{d.ownerName ?? d.ownerId}</td>
                        <td>{fmt.format(d.listingPrice)}</td>
                        <td>
                          <Status value={d.status} />
                        </td>
                        <td>
                          <button type="button" className="link-btn" onClick={() => approveListing(d.id)}>
                            {t('approve')}
                          </button>{' '}
                          <button type="button" className="link-btn" onClick={() => rejectListing(d.id)}>
                            {t('reject')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {!loading && tab === 'donations' && (
            <div className="card">
              <h3>{t('tabDonations')}</h3>
              <label>
                {t('reason')}
                <input
                  value={donationReason}
                  onChange={(e) => setDonationReason(e.target.value)}
                  placeholder={t('rejectedReason')}
                />
              </label>
              {donations.length === 0 ? (
                <p className="muted">{t('noDonationRequests')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('device')}</th>
                      <th>{t('identity')}</th>
                      <th>{t('medical')}</th>
                      <th>{t('status')}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {donations.map((d) => (
                      <tr key={d.id}>
                        <td>RC-{d.id}</td>
                        <td>{d.deviceName ?? d.deviceId}</td>
                        <td>{d.identityStatus}</td>
                        <td>{d.medicalStatus}</td>
                        <td>
                          <Status value={d.status} />
                        </td>
                        <td>
                          <button type="button" className="link-btn" onClick={() => approveDonation(d.id)}>
                            {t('approve')}
                          </button>{' '}
                          <button type="button" className="link-btn" onClick={() => rejectDonation(d.id)}>
                            {t('reject')}
                          </button>{' '}
                          <button type="button" className="link-btn" onClick={() => fulfillDonation(d.id)}>
                            {t('fulfill')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {!loading && tab === 'deliveries' && (
            <div className="card">
              <h3>{t('tabDeliveries')}</h3>
              {deliveries.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('orderNumber')}</th>
                      <th>{t('device')}</th>
                      <th>{t('shippingProvider')}</th>
                      <th>{t('trackingNumber')}</th>
                      <th>{t('status')}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveries.map((d) => (
                      <tr key={d.id}>
                        <td>{d.id}</td>
                        <td>{d.orderId ?? d.donationRequestId ?? '—'}</td>
                        <td>{d.deviceName ?? '—'}</td>
                        <td>{d.shippingProvider ?? '—'}</td>
                        <td>{d.trackingNumber ?? '—'}</td>
                        <td>
                          <Status value={d.status} />
                        </td>
                        <td>
                          <button type="button" className="link-btn" onClick={() => startEditDelivery(d)}>
                            {t('updateDelivery')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {editingDelivery && (
                <form onSubmit={saveDelivery} className="form">
                  <h4>
                    {t('updateDelivery')} #{editingDelivery.id}
                  </h4>
                  <label>
                    {t('deliveryStatus')}
                    <select value={delStatus} onChange={(e) => setDelStatus(e.target.value)}>
                      {DELIVERY_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('trackingNumber')}
                    <input value={delTracking} onChange={(e) => setDelTracking(e.target.value)} />
                  </label>
                  <label>
                    {t('shippingProvider')}
                    <input value={delProvider} onChange={(e) => setDelProvider(e.target.value)} />
                  </label>
                  <label>
                    {t('note')}
                    <input value={delNote} onChange={(e) => setDelNote(e.target.value)} />
                  </label>
                  <button type="submit">{t('save')}</button>{' '}
                  <button type="button" className="link-btn" onClick={() => setEditingDelivery(null)}>
                    {t('cancel')}
                  </button>
                </form>
              )}
            </div>
          )}

          {!loading && tab === 'disputes' && (
            <div className="card">
              <h3>{t('tabDisputes')}</h3>
              {disputes.length === 0 ? (
                <p className="muted">{t('noDisputes')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('orderNumber')}</th>
                      <th>{t('openedBy')}</th>
                      <th>{t('status')}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {disputes.map((d) => (
                      <tr key={d.id}>
                        <td>{d.id}</td>
                        <td>{d.orderId ?? '—'}</td>
                        <td>{d.openedByUserName ?? d.openedByUserId}</td>
                        <td>
                          <Status value={d.status} />
                        </td>
                        <td>
                          {d.status === 'Open' && (
                            <button type="button" className="link-btn" onClick={() => setResolving(d)}>
                              {t('resolve')}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {resolving && (
                <form onSubmit={resolve} className="form">
                  <h4>
                    {t('resolve')} #{resolving.id}
                  </h4>
                  <p className="muted small">{resolving.description}</p>
                  <label>
                    {t('resolutionNote')}
                    <input
                      value={resolveNote}
                      onChange={(e) => setResolveNote(e.target.value)}
                      required
                      maxLength={1000}
                    />
                  </label>
                  <label>
                    {t('resolutionAction')}
                    <input
                      value={resolveAction}
                      onChange={(e) => setResolveAction(e.target.value)}
                      required
                      maxLength={500}
                    />
                  </label>
                  <label>
                    {t('refundAmount')}
                    <input
                      type="number"
                      min={0}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                    />
                  </label>
                  <button type="submit">{t('resolve')}</button>{' '}
                  <button type="button" className="link-btn" onClick={() => setResolving(null)}>
                    {t('cancel')}
                  </button>
                </form>
              )}
            </div>
          )}

          {!loading && tab === 'users' && (
            <div className="card">
              <h3>{t('customerProfiles')}</h3>
              <p className="muted small">{t('customerProfilesHint')}</p>
              {users.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('userCol')}</th>
                      <th>{t('referenceCol')}</th>
                      <th>{t('rolesTypeCol')}</th>
                      <th>{t('verificationCol')}</th>
                      <th>{t('accountStatusCol')}</th>
                      <th>{t('actionCol')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          {u.fullName}
                          <br />
                          <span className="muted small">{u.email}</span>
                        </td>
                        <td>USR-{u.id} · {u.governorateName ?? '—'}</td>
                        <td>{u.roles.join(', ')}</td>
                        <td>{u.verificationStatus}</td>
                        <td>{u.isSuspended ? t('suspended') : t('active')}</td>
                        <td>{userActionCell(u)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {deleteNote && <p className="error">{deleteNote}</p>}
              <p className="muted small">{t('noDeleteEndpoint')}</p>
            </div>
          )}

          {!loading && tab === 'reviewers' && (
            <>
              <div className="card">
                <h3>{t('certifiedReviewers')}</h3>
                <p className="muted small">{t('certifiedReviewersSub')}</p>
                {reviewers.length === 0 ? (
                  <p className="muted">{t('noResults')}</p>
                ) : (
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t('reviewer')}</th>
                        <th>{t('assignedWorkload')}</th>
                        <th>{t('accountStatusCol')}</th>
                        <th>{t('actionCol')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reviewers.map((u) => (
                        <tr key={u.id}>
                          <td>
                            {u.fullName} (REV-{u.id}, {u.governorateName ?? '—'})
                            <br />
                            <span className="muted small">
                              {t('performance')}: {t('resolvedCases')}: {u.completedTransactions}{' '}
                              {t('cases')}
                            </span>
                          </td>
                          <td>—</td>
                          <td>{u.isSuspended ? t('suspended') : t('active')}</td>
                          <td>{userActionCell(u)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                <p className="muted small">{t('noActiveCaseCount')}</p>
                {deleteNote && <p className="error">{deleteNote}</p>}
              </div>

              <div className="card">
                <h3>{t('reviewerAccount')}</h3>
                <div className="row" role="group">
                  <button
                    type="button"
                    className={teamRole === 'Reviewer' ? '' : 'secondary'}
                    onClick={() => setTeamRole('Reviewer')}
                  >
                    {t('addNewReviewer')}
                  </button>
                  <button
                    type="button"
                    className={teamRole === 'Admin' ? '' : 'secondary'}
                    onClick={() => setTeamRole('Admin')}
                  >
                    {t('addNewAdmin')}
                  </button>
                </div>
                <form onSubmit={submitTeam} className="form">
                  <div className="form-row">
                    <label>
                      {t('fullName')}
                      <input
                        value={teamName}
                        onChange={(e) => setTeamName(e.target.value)}
                        required
                        placeholder="Nour Abdelrahman"
                      />
                    </label>
                    <label>
                      {t('mobileNumber')}
                      <input
                        value={teamPhone}
                        onChange={(e) => setTeamPhone(e.target.value)}
                        required
                        placeholder="+20 100 000 0142"
                      />
                    </label>
                    <label>
                      {t('email')}
                      <input
                        type="email"
                        value={teamEmail}
                        onChange={(e) => setTeamEmail(e.target.value)}
                        required
                        placeholder="nour@gmail.com"
                      />
                    </label>
                    <label>
                      {t('govShort')}
                      <select
                        value={teamGov}
                        onChange={(e) => setTeamGov(e.target.value)}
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
                  </div>
                  <button type="submit" className="admin-add-btn" style={{ width: '100%' }}>
                    {teamRole === 'Admin' ? t('addNewAdmin') : t('addReviewerBtn')}
                  </button>
                </form>
                {teamSubmitted && (
                  <p className="muted small centered-note">{t('verificationCodeSent')}</p>
                )}
                {teamMsg && <p className="error">{teamMsg}</p>}
              </div>
            </>
          )}

          {!loading && tab === 'identity' && (
            <div className="card">
              <h3>{t('tabIdentity')}</h3>
              <label>
                {t('note')}
                <input value={identityNotes} onChange={(e) => setIdentityNotes(e.target.value)} />
              </label>
              {identity.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('submittedBy')}</th>
                      <th>{t('documentType')}</th>
                      <th>{t('status')}</th>
                      <th>{t('date')}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {identity.map((v) => (
                      <tr key={v.id}>
                        <td>{v.id}</td>
                        <td>{v.userName ?? v.userId}</td>
                        <td>{v.documentType}</td>
                        <td>
                          <Status value={v.status} />
                        </td>
                        <td>{fmtDate(v.submittedAt)}</td>
                        <td>
                          <button type="button" className="link-btn" onClick={() => verifyIdentity(v.id, true)}>
                            {t('approve')}
                          </button>{' '}
                          <button type="button" className="link-btn" onClick={() => verifyIdentity(v.id, false)}>
                            {t('reject')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {!loading && tab === 'payments' && (
            <div className="card">
              <h3>{t('tabPayments')}</h3>
              <h4>{t('payments')}</h4>
              {payments.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('orderNumber')}</th>
                      <th>{t('provider')}</th>
                      <th>{t('total')}</th>
                      <th>{t('status')}</th>
                      <th>{t('date')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td>{p.id}</td>
                        <td>RC-{p.orderId}</td>
                        <td>{p.provider}</td>
                        <td>{fmt.format(p.amount)}</td>
                        <td>
                          <Status value={p.status} />
                        </td>
                        <td>{fmtDate(p.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <h4>{t('totalRefunds')}</h4>
              {refunds.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('total')}</th>
                      <th>{t('reason')}</th>
                      <th>{t('status')}</th>
                      <th>{t('date')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {refunds.map((r) => (
                      <tr key={r.id}>
                        <td>{r.id}</td>
                        <td>{fmt.format(r.amount)}</td>
                        <td>{r.reason}</td>
                        <td>
                          <Status value={r.status} />
                        </td>
                        <td>{fmtDate(r.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {!loading && tab === 'reports' && (
            <div className="card">
              <h3>{t('tabReports')}</h3>
              <p className="muted small">{t('reportsHint')}</p>
              <form onSubmit={showReport} className="form-row">
                <label>
                  {t('listingType')}
                  <select
                    value={reportListingType}
                    onChange={(e) => setReportListingType(e.target.value)}
                  >
                    <option value="">{t('all')}</option>
                    <option value="Sale">{t('forSale')}</option>
                    <option value="Donation">{t('donation')}</option>
                  </select>
                </label>
                <label>
                  {t('status')}
                  <select
                    value={reportOrderStatus}
                    onChange={(e) => setReportOrderStatus(e.target.value)}
                  >
                    <option value="">{t('all')}</option>
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit">{t('showReport')}</button>
              </form>
              {report && (
                <ul className="plain-list">
                  <li>{t('totalOrders')}: {report.totalOrders}</li>
                  <li>{t('totalDevices')}: {report.totalDevices}</li>
                  <li>{t('soldCount')}: {report.soldCount}</li>
                  <li>{t('donatedCount')}: {report.donatedCount}</li>
                  <li>{t('totalPayments')}: {report.totalPayments}</li>
                  <li>{t('totalRefunds')}: {report.totalRefunds}</li>
                  <li>{t('openDisputes')}: {report.openDisputes}</li>
                </ul>
              )}
            </div>
          )}

          {!loading && tab === 'audit' && (
            <div className="card">
              <h3>{t('recentAdminActions')}</h3>
              <p className="muted small">{t('recentAdminActionsSub')}</p>
              {audit.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('actor')}</th>
                      <th>{t('auditAction')}</th>
                      <th>{t('entity')}</th>
                      <th>
                        {t('from')} → {t('to')}
                      </th>
                      <th>{t('date')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {audit.map((a) => (
                      <tr key={a.id}>
                        <td>{a.actorUserName ?? a.actorUserId}</td>
                        <td>{a.action}</td>
                        <td>
                          {a.entityType} RC-{a.entityId}
                        </td>
                        <td>
                          {a.previousStatus ?? '—'} → {a.newStatus ?? '—'}
                        </td>
                        <td>{fmtDate(a.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {!loading && tab === 'settings' && (
            <div className="card">
              <h3>{t('tabSettings')}</h3>
              {settings.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('settingKey')}</th>
                      <th>{t('newValue')}</th>
                      <th>{t('date')}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {settings.map((s) => (
                      <tr key={s.key}>
                        <td>{s.key}</td>
                        <td>{s.value}</td>
                        <td>{fmtDate(s.updatedAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="link-btn"
                            onClick={() => {
                              setEditingKey(s.key)
                              setNewValue(s.value)
                            }}
                          >
                            {t('edit')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {editingKey && (
                <form onSubmit={saveSetting} className="form">
                  <h4>{editingKey}</h4>
                  <label>
                    {t('newValue')}
                    <input
                      value={newValue}
                      onChange={(e) => setNewValue(e.target.value)}
                      required
                    />
                  </label>
                  <button type="submit">{t('saveSetting')}</button>{' '}
                  <button type="button" className="link-btn" onClick={() => setEditingKey('')}>
                    {t('cancel')}
                  </button>
                </form>
              )}
            </div>
          )}

          {!loading && tab === 'shipping' && (
            <div className="card">
              <h3>{t('tabShipping')}</h3>
              <form onSubmit={addFee} className="form">
                <h4>{t('addShippingFee')}</h4>
                <label>
                  {t('fromGov')}
                  <select value={fromGov} onChange={(e) => setFromGov(e.target.value)} required>
                    <option value="">{t('chooseGovernorate')}</option>
                    {governorates.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('toGov')}
                  <select value={toGov} onChange={(e) => setToGov(e.target.value)} required>
                    <option value="">{t('chooseGovernorate')}</option>
                    {governorates.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('fee')}
                  <input
                    type="number"
                    min={0}
                    value={fee}
                    onChange={(e) => setFee(e.target.value)}
                    required
                  />
                </label>
                <button type="submit">{t('addShippingFee')}</button>
              </form>
              {shipping.length === 0 ? (
                <p className="muted">{t('noResults')}</p>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('fromGov')}</th>
                      <th>{t('toGov')}</th>
                      <th>{t('fee')}</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shipping.map((f) => (
                      <tr key={f.id}>
                        <td>{f.id}</td>
                        <td>{f.fromGovernorateName ?? f.fromGovernorateId}</td>
                        <td>{f.toGovernorateName ?? f.toGovernorateId}</td>
                        <td>{fmt.format(f.fee)}</td>
                        <td>
                          <button type="button" className="link-btn" onClick={() => deleteFee(f.id)}>
                            {t('delete')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
