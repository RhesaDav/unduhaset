import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, Coins, Handshake, TicketPercent, type LucideIcon } from 'lucide-react';
import { CreditSettingSection } from '@/components/settings/CreditSettingSection';
import { DailyRewardSection } from '@/components/settings/DailyRewardSection';
import { PromoCodesSection } from '@/components/settings/PromoCodesSection';
import { ReferralSettingSection } from '@/components/settings/ReferralSettingSection';
import { PageHeader } from '@/components/ui/page-header';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';

interface ConfigTab {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  permission: string;
}

const CONFIG_TABS: ConfigTab[] = [
  {
    id: 'credits',
    label: 'Nilai kredit',
    description: 'Konversi credit ke Rupiah untuk harga produk.',
    icon: Coins,
    permission: 'products:manage',
  },
  {
    id: 'referral',
    label: 'Referral',
    description: 'Bonus referral dan komisi partner.',
    icon: Handshake,
    permission: 'referrals:manage',
  },
  {
    id: 'promos',
    label: 'Kode promo',
    description: 'Diskon dan bonus kredit untuk top up.',
    icon: TicketPercent,
    permission: 'promos:manage',
  },
  {
    id: 'rewards',
    label: 'Hadiah harian',
    description: 'Reward check-in harian pengguna.',
    icon: CalendarCheck,
    permission: 'rewards:manage',
  },
];

export function AdminConfigPage() {
  const { hasPermission } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const visibleTabs = CONFIG_TABS.filter((tab) => hasPermission(tab.permission));
  const requested = searchParams.get('tab');
  const activeTab =
    visibleTabs.find((tab) => tab.id === requested) ?? visibleTabs[0] ?? CONFIG_TABS[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Pengaturan aplikasi"
        description="Kelola nilai kredit, program referral, kode promo, dan hadiah harian dari satu tempat."
      />

      <div className="flex flex-wrap gap-2">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === activeTab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSearchParams({ tab: tab.id }, { replace: true })}
              className={cn(
                'inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors',
                active
                  ? 'border-primary/40 bg-primary-soft text-primary-soft-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-input hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <p className="text-sm text-muted-foreground">{activeTab.description}</p>

      {activeTab.id === 'credits' && <CreditSettingSection />}
      {activeTab.id === 'referral' && <ReferralSettingSection />}
      {activeTab.id === 'promos' && <PromoCodesSection />}
      {activeTab.id === 'rewards' && <DailyRewardSection />}
    </div>
  );
}
