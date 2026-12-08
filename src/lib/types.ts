// Types mirror the backend DTOs exactly (see backend DTOs/*.cs).
// Field names are camelCase in JSON because the API serialises
// C# PascalCase properties that way.

export interface ApiEnvelope<T> {
  success: boolean
  data: T | null
  message?: string | null
  errors?: string[] | null
}

export interface PagedResult<T> {
  items: T[]
  totalCount: number
  page: number
  pageSize: number
}

export interface UserDto {
  id: number
  fullName: string
  email: string
  phoneNumber: string
  profilePictureUrl?: string | null
  governorateId: number
  governorateName?: string | null
  cityId: number
  cityName?: string | null
  isEmailVerified: boolean
  isPhoneVerified: boolean
  verificationStatus: string
  isSuspended: boolean
  roles: string[]
  averageRating: number
  completedTransactions: number
  createdAt: string
}

export interface AuthResponse {
  token: string
  expiresAt: string
  user: UserDto
}

export interface RegisterRequest {
  fullName: string
  email: string
  password: string
  phoneNumber: string
  governorateId: number
  cityId: number
}

export interface UpdateProfileRequest {
  fullName: string
  phoneNumber: string
  profilePictureUrl?: string | null
  governorateId: number
  cityId: number
}

export interface DeviceDto {
  id: number
  ownerId: number
  ownerName?: string | null
  governorateId: number
  governorateName?: string | null
  cityId: number
  cityName?: string | null
  name: string
  brand: string
  model: string
  yearOfPurchase: number
  usageDuration?: string | null
  originalPrice?: number | null
  listingPrice: number
  description?: string | null
  listingType: string // "Sale" | "Donation"
  status: string // Draft | PendingCheck | Available | Reserved | Sold | Donated | Rejected
  condition?: string | null
  hasVerifiedBadge: boolean
  rejectionReason?: string | null
  mediaUrls: string[]
  createdAt: string
  updatedAt: string
}

export interface CreateDeviceRequest {
  name: string
  brand: string
  model: string
  yearOfPurchase: number
  usageDuration?: string
  originalPrice?: number | null
  listingPrice: number
  description?: string
  listingType: 'Sale' | 'Donation'
  condition?: string
  photoUrl?: string
}

export interface GovernorateDto {
  id: number
  name: string
}

export interface CityDto {
  id: number
  governorateId: number
  name: string
}

export interface DeviceSearchParams {
  q?: string
  brand?: string
  listingType?: string
  minPrice?: number
  maxPrice?: number
  condition?: string
  governorateId?: number
  cityId?: number
  sort?: 'newest' | 'price_asc' | 'price_desc'
  page?: number
  pageSize?: number
}

export interface PaymentDto {
  id: number
  orderId: number
  provider: string
  providerTransactionId?: string | null
  amount: number
  status: string
  createdAt: string
  paidAt?: string | null
}

export interface RefundDto {
  id: number
  paymentId: number
  disputeId?: number | null
  amount: number
  reason: string
  status: string
  providerRefundId?: string | null
  createdAt: string
  refundedAt?: string | null
}

export interface DeliveryDto {
  id: number
  orderId?: number | null
  donationRequestId?: number | null
  deviceName?: string | null
  shippingProvider?: string | null
  trackingNumber?: string | null
  status: string // Created | Collected | InTransit | DeliveryAttempt | Delivered | Accepted | Rejected
  inspectionResult?: string | null
  rejectionReason?: string | null
  updatedByAdminId?: number | null
  updatedByAdminName?: string | null
  createdAt: string
  updatedAt: string
}

export interface OrderDto {
  id: number
  buyerId: number
  buyerName?: string | null
  sellerId: number
  sellerName?: string | null
  deviceId: number
  deviceName?: string | null
  devicePrice: number
  shippingFee: number
  commissionPercent: number
  commissionAmount: number
  totalAmount: number // device price + shipping fee (commission is 0% at first)
  orderStatus: string
  deliveryAddress: string
  deliveryGovernorateId: number
  deliveryGovernorateName?: string | null
  deliveryCityId: number
  deliveryCityName?: string | null
  createdAt: string
  cancelledAt?: string | null
  completedAt?: string | null
  payments: PaymentDto[]
  deliveries: DeliveryDto[]
}

export interface CreateOrderRequest {
  deviceId: number
  deliveryAddress: string
  deliveryGovernorateId: number
  deliveryCityId: number
}

export interface PayOrderRequest {
  cardHolder: string
  cardNumber: string
  expiry: string
  cvv: string
}

export interface DonationDocumentDto {
  id: number
  documentType: string
  fileUrl: string
  uploadedAt: string
}

export interface DonationRequestDto {
  id: number
  deviceId: number
  deviceName?: string | null
  donorId: number
  donorName?: string | null
  beneficiaryId: number
  beneficiaryName?: string | null
  requiredDeviceDesc: string
  requiredMedicalUse?: string | null
  identityStatus: string
  medicalStatus: string
  status: string // Pending | UnderReview | Approved | Rejected | Fulfilled
  adminId?: number | null
  decisionReason?: string | null
  decidedAt?: string | null
  createdAt: string
  fulfilledAt?: string | null
  documents: DonationDocumentDto[]
}

export interface CreateDonationRequest {
  requiredDeviceDesc: string
  requiredMedicalUse?: string
  identityDocumentUrl: string
  medicalDocumentUrl: string
}

export interface IdentityVerificationDto {
  id: number
  userId: number
  userName?: string | null
  documentType: string
  documentUrl: string
  status: string // Pending | Verified | Rejected
  reviewedByAdminId?: number | null
  reviewedByAdminName?: string | null
  reviewNotes?: string | null
  submittedAt: string
  reviewedAt?: string | null
}

export interface CaseNoteDto {
  id: number
  authorId: number
  authorName?: string | null
  note: string
  isInfoRequest: boolean
  createdAt: string
}

export interface CaseDto {
  id: number
  caseType: string // Medical | Technical
  donationRequestId?: number | null
  deviceId?: number | null
  deviceName?: string | null
  submittedByUserId: number
  submittedByUserName?: string | null
  reviewerId?: number | null
  reviewerName?: string | null
  status: string // Pending | UnderReview | AdditionalInfoRequired | Verified | Rejected
  createdAt: string
  closedAt?: string | null
  notes: CaseNoteDto[]
}

export interface DisputeEvidenceDto {
  id: number
  uploadedById: number
  uploadedByName?: string | null
  fileUrl: string
  note?: string | null
  uploadedAt: string
}

export interface DisputeDto {
  id: number
  orderId?: number | null
  disputeType: string
  openedByUserId: number
  openedByUserName?: string | null
  description: string
  status: string // Open | Resolved
  resolutionNote?: string | null
  resolutionAction?: string | null
  resolvedByAdminId?: number | null
  createdAt: string
  resolvedAt?: string | null
  evidence: DisputeEvidenceDto[]
}

export interface MessageDto {
  id: number
  conversationId: number
  senderId: number
  senderName?: string | null
  body: string
  isRead: boolean
  sentAt: string
}

export interface ConversationDto {
  id: number
  user1Id: number
  user1Name?: string | null
  user2Id: number
  user2Name?: string | null
  deviceId?: number | null
  deviceName?: string | null
  orderId?: number | null
  donationRequestId?: number | null
  createdAt: string
  lastMessageBody?: string | null
  lastMessageAt?: string | null
  unreadCount: number
  messages: MessageDto[]
}

export interface NotificationDto {
  id: number
  userId: number
  type: string
  title: string
  body?: string | null
  channel: string
  isRead: boolean
  createdAt: string
}

export interface ReviewDto {
  id: number
  reviewerUserId: number
  reviewerUserName?: string | null
  reviewedUserId: number
  reviewedUserName?: string | null
  orderId?: number | null
  donationRequestId?: number | null
  rating: number
  comment?: string | null
  createdAt: string
}

export interface ShippingFeeDto {
  id: number
  fromGovernorateId: number
  fromGovernorateName?: string | null
  toGovernorateId: number
  toGovernorateName?: string | null
  fee: number
}

export interface QuoteResponse {
  fromGovernorateId: number
  toGovernorateId: number
  fee: number
}

export interface SystemSettingDto {
  key: string
  value: string
  updatedAt: string
}

export interface AuditLogDto {
  id: number
  actorUserId: number
  actorUserName?: string | null
  action: string
  entityType: string
  entityId: number
  previousStatus?: string | null
  newStatus?: string | null
  additionalInfo?: string | null
  createdAt: string
}

export interface ReportResultDto {
  totalOrders: number
  totalDevices: number
  soldCount: number
  donatedCount: number
  totalPayments: number
  totalRefunds: number
  openDisputes: number
}

export interface AdminDashboardDto {
  totalUsers: number
  totalDevices: number
  availableDevices: number
  soldDevices: number
  donatedDevices: number
  totalOrders: number
  totalDonationRequests: number
  pendingRequests: number
  pendingCases: number
  openDisputes: number
  totalPayments: number
  totalRefunds: number
  recentOrders: OrderDto[]
  recentAuditLogs: AuditLogDto[]
}
