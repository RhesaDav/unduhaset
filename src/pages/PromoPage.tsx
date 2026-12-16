import { PromoCodesSection } from '@/components/settings/PromoCodesSection';
import { PageHeader } from '@/components/ui/page-header';

export function PromoPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Kode promo"
        description="Kelola promo top up dan promo unduhan produk dari satu tempat."
      />
      <PromoCodesSection />
    </div>
  );
}
