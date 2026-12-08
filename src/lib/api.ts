// Minimal API client for the Used Medical Devices Marketplace backend.
// Base URL: http://localhost:5000 on Tarek's machine (Swagger at /swagger).
// Override with VITE_API_URL in a .env file (see .env.example).
// Mixed-content rule: when this page itself is served over HTTPS, the API
// must be HTTPS too (https://localhost:5001) or the browser blocks the
// calls — so the default follows the page's own protocol.
//
// Every response is the envelope { success, data, message, errors }
// (backend DTOs/ApiResponse.cs). JWT (12h) is stored in localStorage and
// sent as `Authorization: Bearer <token>` when present.
// A 401 clears the token and fires a `recare:unauthorized` window event
// so the app can send the user back to the login page.

import type {
  AdminDashboardDto,
  ApiEnvelope,
  AuditLogDto,
  AuthResponse,
  CaseDto,
  CityDto,
  ConversationDto,
  CreateDeviceRequest,
  CreateDonationRequest,
  CreateOrderRequest,
  DeliveryDto,
  DeviceDto,
  DeviceSearchParams,
  DisputeDto,
  DonationRequestDto,
  GovernorateDto,
  IdentityVerificationDto,
  MessageDto,
  NotificationDto,
  OrderDto,
  PagedResult,
  PaymentDto,
  PayOrderRequest,
  QuoteResponse,
  RefundDto,
  RegisterRequest,
  ReportResultDto,
  ReviewDto,
  ShippingFeeDto,
  SystemSettingDto,
  UpdateProfileRequest,
  UserDto,
} from './types'

export const API_URL =
  import.meta.env.VITE_API_URL ??
  (window.location.protocol === 'https:'
    ? 'https://localhost:5001'
    : 'http://localhost:5000')

const TOKEN_KEY = 'recare_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  }
  // Only send a JSON content type when there is a body to describe.
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`${API_URL}${path}`, { ...init, headers })
  const body = (await res.json().catch(() => null)) as ApiEnvelope<T> | null

  if (res.status === 401) {
    // Session expired / token invalid: drop it and tell the app to log out.
    setToken(null)
    window.dispatchEvent(new Event('recare:unauthorized'))
  }
  if (!res.ok || body?.success === false) {
    const message =
      body?.message ??
      body?.errors?.join(' ') ??
      `Request failed (${res.status})`
    throw new ApiError(res.status, message)
  }
  return body!.data as T
}

/** POST with no request body (approve / verify / fulfil / suspend ...). */
function postNoBody<T>(path: string) {
  return request<T>(path, { method: 'POST' })
}

function query(params: object): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value === undefined || value === '' || value === null) continue
    search.set(key, String(value))
  }
  const s = search.toString()
  return s ? `?${s}` : ''
}

export const api = {
  // --- Auth ---
  register(body: RegisterRequest) {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  login(email: string, password: string) {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },
  logout() {
    return postNoBody<object>('/api/auth/logout')
  },
  me() {
    return request<UserDto>('/api/auth/me')
  },
  forgotPassword(email: string) {
    return request<{ resetToken: string; message: string }>(
      '/api/auth/forgot-password',
      { method: 'POST', body: JSON.stringify({ email }) },
    )
  },
  resetPassword(email: string, token: string, newPassword: string) {
    return request<object>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, token, newPassword }),
    })
  },

  // --- Profile ---
  getMyProfile() {
    return request<UserDto>('/api/users/me')
  },
  updateMyProfile(body: UpdateProfileRequest) {
    return request<UserDto>('/api/users/me', {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },
  submitIdentityVerification(documentType: string, documentUrl: string) {
    return request<IdentityVerificationDto>('/api/users/me/identity-verification', {
      method: 'POST',
      body: JSON.stringify({ documentType, documentUrl }),
    })
  },
  getMyIdentityVerification() {
    return request<IdentityVerificationDto>('/api/users/me/identity-verification')
  },
  getUser(id: number) {
    return request<UserDto>(`/api/users/${id}`)
  },

  // --- Marketplace: GET /api/devices (Available only, public) ---
  searchDevices(params: DeviceSearchParams = {}) {
    return request<PagedResult<DeviceDto>>(`/api/devices${query(params)}`)
  },
  getDevice(id: number) {
    return request<DeviceDto>(`/api/devices/${id}`)
  },
  myDevices(page = 1) {
    return request<PagedResult<DeviceDto>>(`/api/devices/mine?page=${page}&pageSize=20`)
  },
  createDevice(body: CreateDeviceRequest) {
    return request<DeviceDto>('/api/devices', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  updateDevice(id: number, body: CreateDeviceRequest) {
    return request<DeviceDto>(`/api/devices/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  },
  submitDeviceForReview(id: number) {
    return postNoBody<DeviceDto>(`/api/devices/${id}/submit-for-review`)
  },

  // --- Lookups ---
  governorates() {
    return request<GovernorateDto[]>('/api/governorates')
  },
  cities(governorateId: number) {
    return request<CityDto[]>(`/api/governorates/${governorateId}/cities`)
  },
  settings() {
    return request<SystemSettingDto[]>('/api/settings')
  },

  // --- Shipping: GET /api/shipping-fees/quote?from..&to.. (public) ---
  shippingQuote(fromGovernorateId: number, toGovernorateId: number) {
    return request<QuoteResponse>(
      `/api/shipping-fees/quote?fromGovernorateId=${fromGovernorateId}&toGovernorateId=${toGovernorateId}`,
    )
  },
  shippingFees() {
    return request<PagedResult<ShippingFeeDto>>('/api/shipping-fees?pageSize=100')
  },
  createShippingFee(fromGovernorateId: number, toGovernorateId: number, fee: number) {
    return request<ShippingFeeDto>('/api/shipping-fees', {
      method: 'POST',
      body: JSON.stringify({ fromGovernorateId, toGovernorateId, fee }),
    })
  },
  deleteShippingFee(id: number) {
    return request<object>(`/api/shipping-fees/${id}`, { method: 'DELETE' })
  },

  // --- Orders (buyer/seller) ---
  createOrder(body: CreateOrderRequest) {
    return request<OrderDto>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  myOrders(page = 1) {
    return request<PagedResult<OrderDto>>(`/api/orders?page=${page}&pageSize=20`)
  },
  getOrder(id: number) {
    return request<OrderDto>(`/api/orders/${id}`)
  },
  payOrder(id: number, body: PayOrderRequest) {
    return request<OrderDto>(`/api/orders/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  cancelOrder(id: number) {
    return postNoBody<OrderDto>(`/api/orders/${id}/cancel`)
  },
  inspectOrder(id: number, decision: 'Accept' | 'Reject', reason?: string) {
    return request<OrderDto>(`/api/orders/${id}/inspect`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason: reason || undefined }),
    })
  },

  // --- Deliveries ---
  getDelivery(id: number) {
    return request<DeliveryDto>(`/api/deliveries/${id}`)
  },
  getDeliveryByOrder(orderId: number) {
    return request<DeliveryDto>(`/api/deliveries/order/${orderId}`)
  },
  getDeliveryByDonation(donationRequestId: number) {
    return request<DeliveryDto>(`/api/deliveries/donation/${donationRequestId}`)
  },

  // --- Donations ---
  availableDonations(page = 1) {
    return request<PagedResult<DeviceDto>>(`/api/donations/available?page=${page}&pageSize=20`)
  },
  createDonationRequest(deviceId: number, body: CreateDonationRequest) {
    return request<DonationRequestDto>(`/api/donations/${deviceId}/requests`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  myDonationRequests(page = 1) {
    return request<PagedResult<DonationRequestDto>>(`/api/donations/requests?page=${page}&pageSize=20`)
  },
  getDonationRequest(id: number) {
    return request<DonationRequestDto>(`/api/donations/requests/${id}`)
  },

  // --- Disputes ---
  createDispute(body: {
    orderId: number
    disputeType: string
    description: string
    evidenceFileUrl?: string
    evidenceNote?: string
  }) {
    return request<DisputeDto>('/api/disputes', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  myDisputes(page = 1) {
    return request<PagedResult<DisputeDto>>(`/api/disputes/mine?page=${page}&pageSize=20`)
  },
  getDispute(id: number) {
    return request<DisputeDto>(`/api/disputes/${id}`)
  },
  addDisputeEvidence(id: number, fileUrl?: string, note?: string) {
    return request<DisputeDto>(`/api/disputes/${id}/evidence`, {
      method: 'POST',
      body: JSON.stringify({ fileUrl: fileUrl || undefined, note: note || undefined }),
    })
  },

  // --- Messages: note the route is /api/messages (MessagesController),
  // not /api/conversations — the DTOs are ConversationDto / MessageDto. ---
  conversations(page = 1) {
    return request<PagedResult<ConversationDto>>(`/api/messages?page=${page}&pageSize=20`)
  },
  getConversation(id: number) {
    return request<ConversationDto>(`/api/messages/${id}`)
  },
  sendMessage(conversationId: number, body: string) {
    return request<MessageDto>(`/api/messages/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    })
  },
  startConversation(body: {
    otherUserId: number
    deviceId?: number
    orderId?: number
    donationRequestId?: number
  }) {
    return request<ConversationDto>('/api/messages/start', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  // --- Notifications ---
  notifications(page = 1) {
    return request<PagedResult<NotificationDto>>(`/api/notifications?page=${page}&pageSize=20`)
  },
  markNotificationRead(id: number) {
    return postNoBody<NotificationDto>(`/api/notifications/${id}/read`)
  },
  markAllNotificationsRead() {
    return postNoBody<object>('/api/notifications/read-all')
  },

  // --- Reviews (only after Completed order / Fulfilled donation) ---
  createReview(body: {
    orderId?: number
    donationRequestId?: number
    rating: number
    comment?: string
  }) {
    return request<ReviewDto>('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  myReviews() {
    return request<PagedResult<ReviewDto>>('/api/reviews/mine?pageSize=20')
  },
  reviewsOfUser(userId: number) {
    return request<PagedResult<ReviewDto>>(`/api/reviews/user/${userId}?pageSize=20`)
  },

  // --- Reviewer (role Reviewer only) ---
  reviewerCases(caseType?: string, status?: string) {
    return request<PagedResult<CaseDto>>(
      `/api/reviewer/cases${query({ caseType, status, pageSize: 20 })}`,
    )
  },
  getCase(id: number) {
    return request<CaseDto>(`/api/reviewer/cases/${id}`)
  },
  verifyCase(id: number) {
    return postNoBody<CaseDto>(`/api/reviewer/cases/${id}/verify`)
  },
  rejectCase(id: number, reason: string) {
    return request<CaseDto>(`/api/reviewer/cases/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  },
  requestCaseInfo(id: number, note: string) {
    return request<CaseDto>(`/api/reviewer/cases/${id}/request-info`, {
      method: 'POST',
      body: JSON.stringify({ note, isInfoRequest: true }),
    })
  },
  addCaseNote(id: number, note: string) {
    return request<CaseDto>(`/api/reviewer/cases/${id}/notes`, {
      method: 'POST',
      body: JSON.stringify({ note, isInfoRequest: false }),
    })
  },

  // --- Admin (role Admin only) ---
  adminDashboard() {
    return request<AdminDashboardDto>('/api/admin/dashboard')
  },
  adminUsers(page = 1) {
    return request<PagedResult<UserDto>>(`/api/admin/users?page=${page}&pageSize=20`)
  },
  suspendUser(id: number) {
    return postNoBody<UserDto>(`/api/admin/users/${id}/suspend`)
  },
  unsuspendUser(id: number) {
    return postNoBody<UserDto>(`/api/admin/users/${id}/unsuspend`)
  },
  adminIdentityVerifications(page = 1) {
    return request<PagedResult<IdentityVerificationDto>>(
      `/api/admin/identity-verifications?page=${page}&pageSize=20`,
    )
  },
  verifyIdentity(id: number, approve: boolean, notes?: string) {
    return request<IdentityVerificationDto>(`/api/admin/identity-verifications/${id}/verify`, {
      method: 'POST',
      body: JSON.stringify({ approve, notes: notes || undefined }),
    })
  },
  adminListings(page = 1) {
    return request<PagedResult<DeviceDto>>(`/api/admin/listings?page=${page}&pageSize=20`)
  },
  approveListing(id: number) {
    return postNoBody<DeviceDto>(`/api/admin/listings/${id}/approve`)
  },
  rejectListing(id: number, reason: string) {
    return request<DeviceDto>(`/api/admin/listings/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  },
  adminOrders(page = 1) {
    return request<PagedResult<OrderDto>>(`/api/admin/orders?page=${page}&pageSize=20`)
  },
  adminDeliveries(status?: string, page = 1) {
    return request<PagedResult<DeliveryDto>>(
      `/api/admin/deliveries${query({ status, page, pageSize: 20 })}`,
    )
  },
  updateDelivery(id: number, body: {
    status: string
    trackingNumber?: string
    shippingProvider?: string
    note?: string
  }) {
    return request<DeliveryDto>(`/api/admin/deliveries/${id}/update`, {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },
  adminDonations(page = 1) {
    return request<PagedResult<DonationRequestDto>>(`/api/admin/donations?page=${page}&pageSize=20`)
  },
  approveDonation(id: number) {
    return postNoBody<DonationRequestDto>(`/api/admin/donations/${id}/approve`)
  },
  rejectDonation(id: number, reason: string) {
    return request<DonationRequestDto>(`/api/admin/donations/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    })
  },
  fulfillDonation(id: number) {
    return postNoBody<DonationRequestDto>(`/api/admin/donations/${id}/fulfill`)
  },
  adminPayments(page = 1) {
    return request<PagedResult<PaymentDto>>(
      `/api/admin/payments?page=${page}&pageSize=20`,
    )
  },
  adminRefunds(page = 1) {
    return request<PagedResult<RefundDto>>(`/api/admin/refunds?page=${page}&pageSize=20`)
  },
  adminDisputes(page = 1) {
    return request<PagedResult<DisputeDto>>(`/api/admin/disputes?page=${page}&pageSize=20`)
  },
  resolveDispute(id: number, note: string, action: string, refundAmount?: number) {
    return request<DisputeDto>(`/api/admin/disputes/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ note, action, refundAmount }),
    })
  },
  adminReports(params: Record<string, string | number | undefined> = {}) {
    return request<ReportResultDto>(`/api/admin/reports${query(params)}`)
  },
  adminAuditLog() {
    return request<AuditLogDto[]>('/api/admin/audit-log')
  },
  adminSettings() {
    return request<SystemSettingDto[]>('/api/admin/settings')
  },
  updateAdminSetting(key: string, value: string) {
    return request<SystemSettingDto>(`/api/admin/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    })
  },
}

export { ApiError }
