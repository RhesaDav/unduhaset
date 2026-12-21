export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface RoleSummary {
  id: string;
  name: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt?: string;
  role: RoleSummary;
  permissions: string[];
}

export interface UserItem {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  role: RoleSummary;
}

export interface PermissionItem {
  id: string;
  name: string;
  description: string | null;
}

export interface RoleItem {
  id: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: PermissionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface DownloadOption {
  id: string;
  productId: string;
  source: string;
  description: string;
  productName: string;
  priceCredits: number | null;
  originalPriceCredits: number | null;
  discountCredits: number;
  promoCode: string | null;
  promoType: PromoType | null;
  promoRemainingUses: number | null;
  priceRupiah: number | null;
  rupiahPerCredit: number | null;
  canOrder: boolean;
  selected: boolean;
}

export interface DownloadQuote {
  id: string;
  url: string;
  source: string;
  title: string;
  thumbnail: string | null;
  expiresAt: string;
  options: DownloadOption[];
}

export interface DownloadOutput {
  url: string;
  ext: string;
  sizeKb: number;
  width: number;
  height: number;
}

export interface DownloadOrder {
  id: string;
  url: string;
  source: string;
  title: string;
  thumbnail: string | null;
  productId: string;
  optionDescription: string;
  priceCredits: number;
  priceRupiah: number | null;
  rupiahPerCredit: number | null;
  isDuplicated: boolean;
  status: 'submitting' | 'processing' | 'ready' | 'failed' | 'needs_review' | string;
  providerStatus: number | null;
  output: DownloadOutput[] | null;
  failureMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WalletTransaction {
  id: string;
  type: string;
  amount: number;
  balanceAfter: number;
  note: string | null;
  createdAt: string;
}

export interface WalletData {
  balance: number;
  rupiahPerCredit: number | null;
  transactions: WalletTransaction[];
}

export interface CategoryItem {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  _count?: { products: number };
}

export interface Product {
  id: string;
  name: string;
  providerId: string;
  categoryId?: string | null;
  category: { id: string; name: string } | null;
  priceCredits: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreditSetting {
  id: string;
  rupiahPerCredit: number | null;
  updatedAt: string;
}

export interface ReferralSummary {
  referralCode: string;
  referralCount: number;
  qualifiedReferralCount: number;
  referrerBonusCount: number;
  referrerBonusCreditsEarned: number;
  firstTopupBonusCreditsEarned: number;
  referralBonusRemainderRupiah: number;
  program: ReferralProgramSetting;
}

export interface ReferralProgramSetting {
  id?: string;
  isActive: boolean;
  firstTopupBonusPct: number;
  minFirstTopupRupiah: number;
  referrerTopupPct: number;
  referrerMonthlyCapCredits: number | null;
  updatedAt?: string;
}

export type TopupStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED';

export interface TopupTransaction {
  id: string;
  orderId: string;
  amount: number;
  credits: number;
  uniqueCode: number;
  totalAmount: number;
  status: TopupStatus;
  qrisString: string | null;
  qrImageUrl: string | null;
  expiresAt: string;
  paidAt: string | null;
  promoCodeId: string | null;
  promoDiscount: number;
  promoBonusCredits: number;
  promoCode: { code: string } | null;
  createdAt: string;
}

export interface PublicBundleItem {
  id: string;
  quota: number;
  product: { id: string; name: string };
}

export interface PublicBundle {
  id: string;
  name: string;
  description: string | null;
  priceCredits: number;
  priceRupiah: number;
  validDays: number | null;
  items: PublicBundleItem[];
}

export interface BundleEntitlementItem {
  id: string;
  quotaTotal: number;
  quotaUsed: number;
  expiresAt: string | null;
  product: { id: string; name: string };
  bundlePurchase: { bundle: { name: string } };
}

export type BundlePurchaseStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED';
export type BundlePaymentMethod = 'WALLET' | 'QRIS';

export interface BundlePurchase {
  id: string;
  orderId: string;
  providerRef?: string | null;
  paymentMethod: BundlePaymentMethod;
  status: BundlePurchaseStatus;
  priceCredits: number;
  amountRupiah: number;
  uniqueCode: number;
  totalAmount: number;
  qrisString?: string | null;
  qrImageUrl?: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt?: string;
  bundle: { id: string; name: string };
}

export interface QrisPurchaseResponse {
  purchase: BundlePurchase;
}

export type PromoType =
  'BONUS_CREDITS' | 'PERCENT' | 'FIRST_TOPUP_BONUS' | 'PRODUCT_FREE' | 'PRODUCT_PERCENT';

export interface PublicProduct {
  id: string;
  name: string;
  providerId: string;
  priceCredits: number;
  category: { id: string; name: string } | null;
}

export interface PublicProductList {
  products: PublicProduct[];
  rupiahPerCredit: number | null;
}

export interface PromoProductOption {
  id: string;
  name: string;
  providerId: string;
  priceCredits: number;
  isActive: boolean;
}

export interface PromoCode {
  id: string;
  code: string;
  description: string | null;
  type: PromoType;
  value: number;
  productId: string | null;
  product?: { id: string; name: string; providerId: string } | null;
  maxUses: number | null;
  maxUsesPerUser: number;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { redemptions: number };
  pendingUses?: number;
}

export interface PromoPreview {
  code: string;
  description: string | null;
  type: PromoType;
  value: number;
  discountAmount: number | null;
  bonusCredits: number;
  maxUsesPerUser: number;
  expiresAt: string | null;
}

export interface ClaimedDownloadPromo {
  id: string;
  code: string;
  description: string | null;
  type: PromoType;
  value: number;
  expiresAt: string | null;
  claimedAt: string;
  remainingUses: number;
  product: {
    id: string;
    name: string;
    providerId: string;
    priceCredits: number;
  };
}

export interface ClaimedDownloadPromoList {
  promos: ClaimedDownloadPromo[];
}

export interface ClaimDownloadPromoResult {
  alreadyClaimed: boolean;
  promo: ClaimedDownloadPromo;
}

export interface DailyRewardStatus {
  isActive: boolean;
  credits: number;
  streakCycleDays: number;
  streakBonusCredits: number;
  canClaim: boolean;
  todayClaim: { streak: number; credits: number; claimedAt: string } | null;
  streak: number;
  nextRewardCredits: number;
}

export interface DailyRewardClaimResult {
  claim: { id: string; streak: number; credits: number; createdAt: string };
  streak: number;
  credits: number;
  bonus: number;
}

export interface DailyRewardSetting {
  id: string;
  isActive: boolean;
  credits: number;
  streakCycleDays: number;
  streakBonusCredits: number;
  updatedAt: string;
}

export interface OverviewStats {
  role: string;
  balance: number;
  totalDownloads: number;
  creditsSpent: number;
  creditsToppedUp: number;
  referralCount: number;
  totalUsers?: number;
  totalRevenue?: number;
  paidTopups?: number;
  totalOrders?: number;
  pendingTopups?: number;
  activePromos?: number;
  claimsToday?: number;
}

export interface AdminWalletItem {
  id: string;
  name: string;
  email: string;
  role: { name: string };
  wallet: { balance: number } | null;
}

export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

export interface AnalyticsOverview {
  scope: 'admin';
  range: AnalyticsRange;
  summary: {
    qrisRevenue: number;
    paidTopupCount: number;
    pendingTopupCount: number;
    averageTopup: number;
    conversionRate: number;
    creditsUsed: number;
    ordersCount: number;
    referralBonusCredits: number;
    newUsersCount: number;
    payingUsersCount: number;
  };
  dailyRevenue: Array<{
    date: string;
    amount: number;
    count: number;
  }>;
  topSources: Array<{
    source: string;
    ordersCount: number;
    creditsUsed: number;
  }>;
}

export interface DownloadSourceItem {
  providerId: string;
  name: string;
}

export interface AdminTopupItem extends TopupTransaction {
  user: {
    id: string;
    name: string;
    email: string;
    role: { name: string };
  };
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  data: unknown;
  readAt: string | null;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface ChatConversationSummary {
  id: string;
  status: string;
  assignedToId: string | null;
  lastMessageAt: string;
  unread: number;
}

export interface ChatUserPayload {
  conversation: ChatConversationSummary | null;
  messages: ChatMessageItem[];
}

export interface AdminChatLastMessage {
  id: string;
  body: string;
  senderId: string;
  createdAt: string;
}

export interface AdminChatConversation {
  id: string;
  status: string;
  lastMessageAt: string;
  adminUnread: number;
  createdAt: string;
  user: { id: string; name: string; email: string; role: { name: string } };
  assignedTo: { id: string; name: string } | null;
  lastMessage: AdminChatLastMessage | null;
}

export interface AdminChatConversationDetail {
  conversation: {
    id: string;
    userId: string;
    status: string;
    assignedToId: string | null;
    lastMessageAt: string;
    userUnread: number;
    adminUnread: number;
    createdAt: string;
    user: { id: string; name: string; email: string; role: { name: string } };
    assignedTo: { id: string; name: string } | null;
  };
  messages: ChatMessageItem[];
}
