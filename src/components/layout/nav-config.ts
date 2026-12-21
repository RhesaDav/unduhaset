import {
  BarChart3,
  Bell,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Download,
  Gift,
  Headset,
  LayoutDashboard,
  ReceiptText,
  Settings2,
  Shield,
  TicketPercent,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  permission?: string | string[];
  keywords?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ruang kerja',
    items: [
      {
        label: 'Beranda',
        to: '/dashboard',
        icon: LayoutDashboard,
        keywords: 'home statistik aktivitas',
      },
      {
        label: 'Unduh aset',
        to: '/download',
        icon: Download,
        permission: 'downloads:create',
        keywords: 'download aset generate',
      },
      {
        label: 'Riwayat unduhan',
        to: '/history',
        icon: Clock3,
        permission: 'downloads:read',
        keywords: 'history order',
      },
      {
        label: 'Dompet kredit',
        to: '/wallet',
        icon: Wallet,
        permission: 'wallet:read',
        keywords: 'saldo topup kredit',
      },
      {
        label: 'Referral',
        to: '/referrals',
        icon: Gift,
        permission: 'referrals:read',
        keywords: 'ajak teman partner komisi',
      },
      {
        label: 'Notifikasi',
        to: '/notifications',
        icon: Bell,
        keywords: 'notif pemberitahuan inbox',
      },
    ],
  },
  {
    label: 'Admin',
    items: [
      {
        label: 'Produk',
        to: '/products',
        icon: CircleDollarSign,
        permission: 'products:manage',
        keywords: 'product harga katalog',
      },
      {
        label: 'Kode promo',
        to: '/admin/promos',
        icon: TicketPercent,
        permission: 'promos:manage',
        keywords: 'promo voucher kode diskon gratis',
      },
      {
        label: 'Pengaturan aplikasi',
        to: '/admin/config',
        icon: Settings2,
        permission: ['products:manage', 'referrals:manage', 'rewards:manage'],
        keywords: 'config pengaturan referral reward kredit',
      },
      {
        label: 'Kelola saldo',
        to: '/admin/wallets',
        icon: CreditCard,
        permission: 'wallet:manage',
        keywords: 'saldo user topup admin',
      },
      {
        label: 'Performa & pemasukan',
        to: '/analytics',
        icon: BarChart3,
        permission: ['wallet:manage', 'referrals:read'],
        keywords: 'performa pemasukan omzet revenue',
      },
      {
        label: 'Riwayat top up',
        to: '/admin/topups',
        icon: ReceiptText,
        permission: 'wallet:manage',
        keywords: 'topup qris payment invoice',
      },
      {
        label: 'Pengguna',
        to: '/users',
        icon: Users,
        permission: 'users:read',
        keywords: 'user akun',
      },
      {
        label: 'Inbox bantuan',
        to: '/admin/support',
        icon: Headset,
        permission: 'chat:manage',
        keywords: 'chat customer service support bantuan inbox',
      },
      {
        label: 'Peran & akses',
        to: '/roles',
        icon: Shield,
        permission: 'roles:read',
        keywords: 'role permission akses',
      },
    ],
  },
];

export const MOBILE_TAB_ITEMS: NavItem[] = [
  { label: 'Beranda', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Unduh', to: '/download', icon: Download, permission: 'downloads:create' },
  { label: 'Riwayat', to: '/history', icon: Clock3, permission: 'downloads:read' },
  { label: 'Dompet', to: '/wallet', icon: Wallet, permission: 'wallet:read' },
  { label: 'Referral', to: '/referrals', icon: Gift, permission: 'referrals:read' },
];

export const ROUTE_TITLES: Record<string, { title: string; description: string }> = {
  '/dashboard': { title: 'Beranda', description: 'Statistik, aktivitas, dan hadiah harian Anda.' },
  '/download': { title: 'Unduh aset', description: 'Tempel tautan dan unduh aset digital.' },
  '/history': { title: 'Riwayat unduhan', description: 'Semua pesanan dan tautan unduhan Anda.' },
  '/wallet': { title: 'Dompet kredit', description: 'Saldo, top up, dan mutasi kredit Anda.' },
  '/wallet/pembayaran/topup': {
    title: 'Pembayaran top up',
    description: 'Selesaikan pembayaran QRIS untuk menambah saldo kredit.',
  },
  '/wallet/pembayaran/paket': {
    title: 'Pembayaran paket',
    description: 'Selesaikan pembayaran QRIS untuk mengaktifkan paket kuota.',
  },
  '/referrals': { title: 'Referral', description: 'Bagikan kode dan dapatkan bonus kredit.' },
  '/notifications': {
    title: 'Notifikasi',
    description: 'Pemberitahuan aktivitas akun dan pesanan Anda.',
  },
  '/admin/support': {
    title: 'Inbox bantuan',
    description: 'Balas percakapan member.',
  },
  '/admin/config': {
    title: 'Pengaturan aplikasi',
    description: 'Kelola nilai kredit, referral, dan hadiah harian.',
  },
  '/admin/promos': {
    title: 'Kode promo',
    description: 'Kelola promo top up dan promo unduhan produk.',
  },
  '/products': { title: 'Produk', description: 'Kelola katalog produk dan harga kredit.' },
  '/settings/credits': { title: 'Nilai kredit', description: 'Tentukan nilai rupiah per kredit.' },
  '/admin/wallets': { title: 'Kelola saldo', description: 'Sesuaikan saldo kredit pengguna.' },
  '/admin/topups': {
    title: 'Riwayat top up',
    description: 'Monitoring tagihan QRIS lintas pengguna.',
  },
  '/users': { title: 'Pengguna', description: 'Kelola akun dan akses pengguna.' },
  '/roles': { title: 'Peran & akses', description: 'Atur peran dan izin granular.' },
};

export function isNavItemActive(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function getRouteMeta(pathname: string) {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  const match = Object.keys(ROUTE_TITLES)
    .filter((key) => pathname.startsWith(`${key}/`))
    .sort((a, b) => b.length - a.length)[0];
  return match ? ROUTE_TITLES[match] : undefined;
}

export function filterNavByPermission(hasPermission: (permission: string) => boolean): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) =>
        !item.permission ||
        (Array.isArray(item.permission)
          ? item.permission.some((perm) => hasPermission(perm))
          : hasPermission(item.permission)),
    ),
  })).filter((group) => group.items.length > 0);
}
