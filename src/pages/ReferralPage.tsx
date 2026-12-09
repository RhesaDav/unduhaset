import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useReducedMotion } from 'motion/react';
import { Check, Copy, Gift, Link2, MessageCircle, Sparkles, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { SkeletonCard } from '@/components/ui/skeleton';
import { StatCard } from '@/components/ui/stat-card';
import { api, getApiErrorMessage } from '@/lib/api';
import { appConfig } from '@/config/env';
import { staggerContainer, staggerItem } from '@/lib/motion';
import type { ApiResponse, ReferralSummary } from '@/types/api';

export function ReferralPage() {
  const reduceMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['referral-summary'],
    queryFn: async () => (await api.get<ApiResponse<ReferralSummary>>('/referrals/me')).data.data,
  });

  const referralLink = data
    ? `${window.location.origin}/register?ref=${encodeURIComponent(data.referralCode)}`
    : '';

  const copyLink = async () => {
    await navigator.clipboard.writeText(referralLink);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const shareIncentive = data
    ? data.isPartner
      ? data.program.newMemberBonusCredits > 0
        ? ` Member baru mendapat ${data.program.newMemberBonusCredits} point setelah aktif.`
        : ''
      : data.program.newMemberBonusCredits > 0 && data.program.memberReferrerBonusCredits > 0
        ? ` Kita berdua mendapat bonus setelah unduhan pertama berhasil.`
        : data.program.newMemberBonusCredits > 0
          ? ` Kamu mendapat bonus setelah unduhan pertama berhasil.`
          : ''
    : '';
  const shareText = data
    ? `Download aset digital di ${appConfig.appName} — daftar melalui link saya.${shareIncentive} ${referralLink}`
    : '';
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const formatRupiah = (amount: number) => `Rp${amount.toLocaleString('id-ID')}`;

  if (isLoading)
    return (
      <div className="space-y-6">
        <PageHeader title="Program referral" description="Memuat data program…" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      </div>
    );
  if (isError)
    return (
      <div className="rounded-xl border border-error/20 bg-error-soft p-4 text-sm text-error-text">
        {getApiErrorMessage(error, 'Gagal memuat program referral.')}
      </div>
    );
  if (!data) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Referral"
        title={data.isPartner ? 'Program Partner' : 'Ajak teman'}
        description="Ajak teman bergabung. Bonus diberikan setelah syarat top up dan unduhan berhasil terpenuhi."
        actions={
          <Badge variant={data.program.isActive ? 'success' : 'outline'}>
            {data.program.isActive ? 'Aktif' : 'Belum aktif'}
          </Badge>
        }
      />

      {!data.program.isActive && (
        <div className="rounded-xl border border-warning/25 bg-warning-soft p-4 text-sm text-warning-text">
          Program belum diaktifkan admin. Anda tetap bisa menyalin tautan referral untuk dibagikan.
        </div>
      )}

      <motion.div
        variants={staggerContainer}
        initial={reduceMotion ? false : 'hidden'}
        animate="show"
        className="space-y-6"
      >
        <motion.div variants={staggerItem}>
          <Card className="relative overflow-hidden border-primary/20 bg-primary-soft/40">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary/10 blur-3xl"
            />
            <CardHeader className="relative">
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-card text-primary shadow-xs">
                  <Link2 className="h-4 w-4" />
                </span>
                Tautan referral Anda
              </CardTitle>
              <CardDescription>
                Kode ini menghubungkan pendaftaran member baru ke akun Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="relative">
              <div className="flex flex-col gap-3 sm:flex-row">
                <code className="flex min-h-10 min-w-0 flex-1 items-center overflow-hidden rounded-lg border border-border bg-card px-3 font-mono text-sm text-foreground">
                  <span className="truncate">{referralLink}</span>
                </code>
                <Button onClick={copyLink} className="shrink-0">
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Tersalin' : 'Salin tautan'}
                </Button>
                <Button variant="outline" asChild className="shrink-0">
                  <a href={whatsappShareUrl} target="_blank" rel="noreferrer">
                    <MessageCircle className="h-4 w-4" />
                    Bagikan via WhatsApp
                  </a>
                </Button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>Kode:</span>
                <Badge variant="secondary" className="font-mono">
                  {data.referralCode}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={staggerItem} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={<Users className="h-5 w-5" />}
            tone="primary"
            label="Pendaftaran dari tautan"
            value={data.referralCount.toLocaleString('id-ID')}
          />
          <StatCard
            icon={<Check className="h-5 w-5" />}
            tone="success"
            label="Referral berhasil"
            value={data.convertedReferralCount.toLocaleString('id-ID')}
          />
          <StatCard
            icon={<Gift className="h-5 w-5" />}
            tone="warning"
            label="Bonus selamat datang"
            value={`${data.welcomeCreditsEarned.toLocaleString('id-ID')} kredit`}
          />
          {data.isPartner ? (
            <StatCard
              icon={<Sparkles className="h-5 w-5" />}
              tone="primary"
              label="Komisi partner"
              value={`${data.partnerCommissionCredits.toLocaleString('id-ID')} kredit`}
              hint={`${data.partnerCommissionCount} order · ${formatRupiah(data.partnerCommissionPendingRupiah)} menuju point berikutnya`}
            />
          ) : (
            <StatCard
              icon={<Gift className="h-5 w-5" />}
              tone="default"
              label="Bonus ajak teman"
              value={`${data.referralCreditsEarned.toLocaleString('id-ID')} kredit`}
            />
          )}
        </motion.div>

        <motion.div variants={staggerItem}>
          <Card>
            <CardHeader>
              <CardTitle>Cara kerja</CardTitle>
              <CardDescription>
                Reward dihitung otomatis setelah syarat program terpenuhi.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              {[
                'Teman mendaftar melalui tautan Anda. Atribusi tersimpan pada akun sejak pendaftaran.',
                data.program.minimumTopupRupiah > 0
                  ? `Setelah total top up lunas mencapai ${formatRupiah(data.program.minimumTopupRupiah)} dan satu unduhan berhasil, member baru mendapat ${data.program.newMemberBonusCredits} point.`
                  : `Setelah satu unduhan berhasil, member baru mendapat ${data.program.newMemberBonusCredits} point.`,
                data.isPartner
                  ? `Anda mendapat komisi ${data.program.merchantCommissionPct}% dari unduhan sukses referral selama ${data.program.merchantAttributionDays === 0 ? 'tanpa batas waktu' : `${data.program.merchantAttributionDays} hari sejak pendaftaran`}. Sisa komisi rupiah diakumulasikan sampai cukup menjadi point.`
                  : `Anda mendapat ${data.program.memberReferrerBonusCredits} point setelah teman memenuhi syarat aktivasi.`,
              ].map((text, index) => (
                <div key={index} className="rounded-xl border border-border/80 bg-muted/30 p-4">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary-soft-foreground">
                    {index + 1}
                  </span>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>

        {data.isPartner && (
          <motion.div variants={staggerItem}>
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-xs leading-relaxed text-muted-foreground">
              Komisi saat ini dicatat sebagai kredit di dompet partner, belum berupa pembayaran
              tunai.
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
