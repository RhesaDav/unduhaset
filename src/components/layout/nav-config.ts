import {
  BarChart3,
  CircleDollarSign,
  Clock3,
  CreditCard,
  Download,
  Gift,
  LayoutDashboard,
  ReceiptText,
  Settings2,
  Shield,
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
      { label: 'Beranda', to: '/dashboard', icon: LayoutDashboard, keywords: 'home statistik aktivitas' },
      { label: 'Unduh aset', to: '/download', icon: Download, permission: 'downloads:create', keywords: 'download aset generate' },
      { label: 'Riwayat unduhan', to: '/history', icon: Clock3, permission: 'downloads:read', keywords: 'history order' },
      { label: 'Dompet kredit', to: '/wallet', icon: Wallet, permission: 'wallet:read', keywords: 'saldo topup kredit' },
      { label: 'Referral', to: '/referrals', icon: Gift, permission: 'referrals:read', keywords: 'ajak teman partner komisi' },
    ],
  },
  {
    label: 'Admin',
    items: [
      { label: 'Produk', to: '/products', icon: CircleDollarSign, permission: 'products:manage', keywords: 'product harga katalog' },
      { label: 'Pengaturan aplikasi', to: '/admin/config', icon: Settings2, permission: ['products:manage', 'referrals:manage', 'promos:manage', 'rewards:manage'], keywords: 'config pengaturan referral promo reward kredit' },
      { label: 'Kelola saldo', to: '/admin/wallets', icon: CreditCard, permission: 'wallet:manage', keywords: 'saldo user topup admin' },
      { label: 'Performa & pemasukan', to: '/analytics', icon: BarChart3, permission: ['wallet:manage', 'referrals:read'], keywords: 'performa pemasukan omzet revenue' },
      { label: 'Riwayat top up', to: '/admin/topups', icon: ReceiptText, permission: 'wallet:manage', keywords: 'topup qris payment invoice' },
      { label: 'Pengguna', to: '/users', icon: Users, permission: 'users:read', keywords: 'user akun' },
      { label: 'Peran & akses', to: '/roles', icon: Shield, permission: 'roles:read', keywords: 'role permission akses' },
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
  '/referrals': { title: 'Referral', description: 'Bagikan kode dan dapatkan bonus kredit.' },
  '/admin/config': { title: 'Pengaturan aplikasi', description: 'Kelola nilai kredit, referral, promo, dan hadiah harian.' },
  '/products': { title: 'Produk', description: 'Kelola katalog produk dan harga kredit.' },
  '/settings/credits': { title: 'Nilai kredit', description: 'Tentukan nilai rupiah per kredit.' },  '/admin/wallets': { title: 'Kelola saldo', description: 'Sesuaikan saldo kredit pengguna.' },
  '/admin/topups': { title: 'Riwayat top up', description: 'Monitoring tagihan QRIS lintas pengguna.' },
  '/users': { title: 'Pengguna', description: 'Kelola akun dan akses pengguna.' },
  '/roles': { title: 'Peran & akses', description: 'Atur peran dan izin granular.' },
};

export function filterNavByPermission(
  hasPermission: (permission: string) => boolean,
): NavGroup[] {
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
