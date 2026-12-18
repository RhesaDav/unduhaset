import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ThemeToggle } from '@/components/theme/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { appConfig } from '@/config/env';

const STEPS = [
  {
    icon: Mail,
    title: 'Gunakan email terdaftar',
    description:
      'Kirim permintaan dari alamat email yang kamu pakai saat mendaftar agar kami dapat mencocokkan akun.',
  },
  {
    icon: ShieldCheck,
    title: 'Verifikasi kepemilikan',
    description:
      'Tim dukungan akan meminta konfirmasi sederhana untuk memastikan permintaan berasal dari pemilik akun.',
  },
  {
    icon: KeyRound,
    title: 'Terima password sementara',
    description:
      'Setelah terverifikasi, kamu akan menerima password sementara dan diminta segera menggantinya.',
  },
];

export function ForgotPasswordPage() {
  const mailtoHref = `mailto:${appConfig.supportEmail}?subject=Permintaan%20reset%20password%20${encodeURIComponent(
    appConfig.appName,
  )}&body=${encodeURIComponent(
    'Halo tim dukungan,\n\nSaya lupa password akun saya.\nEmail akun: \n\nTerima kasih.',
  )}`;

  return (
    <div className="app-canvas flex min-h-screen flex-col">
      <header className="border-b border-border/40 glass">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo size="sm" />
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke halaman masuk
            </Link>
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="space-y-2 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
            <KeyRound className="h-6 w-6" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Lupa password?
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Reset password dilakukan oleh tim dukungan setelah verifikasi kepemilikan akun. Ikuti
            langkah berikut:
          </p>
        </div>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Langkah pemulihan</CardTitle>
            <CardDescription>
              Proses ini melindungi akun dan saldo kreditmu dari pengambilalihan.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <ol className="space-y-4">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="flex gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-sm font-bold text-primary-soft-foreground">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                        <Icon className="h-4 w-4 text-primary" />
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>

            <Button asChild size="lg" className="w-full">
              <a href={mailtoHref}>Ajukan reset via email</a>
            </Button>

            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              Atau kirim email langsung ke{' '}
              <a
                href={`mailto:${appConfig.supportEmail}`}
                className="font-medium text-primary hover:underline"
              >
                {appConfig.supportEmail}
              </a>
              . Kami tidak pernah meminta password lamamu melalui email atau chat.
            </p>
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Ingat passwordmu?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Masuk di sini
          </Link>
        </p>
      </main>
    </div>
  );
}
