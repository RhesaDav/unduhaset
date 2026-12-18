import { useEffect, useState, type InputHTMLAttributes } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AlertCircle, Eye, EyeOff, Gift, Loader2, Lock, Mail, User } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AUTH_QUERY_KEY } from '@/hooks/useAuth';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

const registerSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().email('Masukkan alamat email yang valid'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  referralCode: z.string().max(40).optional(),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

const REFERRAL_STORAGE_KEY = 'referral_code';

function IconInput({
  icon: Icon,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon: typeof Mail }) {
  return (
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input className={cn('h-11 pl-9', className)} {...props} />
    </div>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const urlReferralCode = searchParams.get('ref');

  useEffect(() => {
    if (urlReferralCode) localStorage.setItem(REFERRAL_STORAGE_KEY, urlReferralCode);
  }, [urlReferralCode]);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      referralCode:
        urlReferralCode ?? localStorage.getItem(REFERRAL_STORAGE_KEY) ?? '',
    },
  });

  const referralCodeValue = watch('referralCode');

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    try {
      await api.post('/auth/register', {
        ...values,
        referralCode: values.referralCode?.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
      localStorage.removeItem(REFERRAL_STORAGE_KEY);
      navigate('/dashboard');
    } catch (error) {
      setServerError(getApiErrorMessage(error, 'Gagal membuat akun'));
    }
  };

  return (
    <AuthShell
      title="Buat akun baru"
      description="Daftar gratis untuk mulai mengunduh aset digital dengan kredit."
      footer={
        <>
          Sudah punya akun?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Masuk di sini
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && (
          <div className="flex items-start gap-2 rounded-lg border border-error/25 bg-error-soft p-3 text-sm text-error-text">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        {referralCodeValue?.trim() && (
          <div className="flex items-start gap-2 rounded-lg border border-primary/25 bg-primary-soft p-3 text-sm text-primary-soft-foreground">
            <Gift className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Kamu diundang teman — dapatkan bonus kredit setelah unduhan pertamamu berhasil.
            </span>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="name">Nama lengkap</Label>
          <IconInput
            id="name"
            icon={User}
            placeholder="Nama kamu"
            autoComplete="name"
            {...register('name')}
          />
          {errors.name && <p className="text-xs text-error-text">{errors.name.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <IconInput
            id="email"
            icon={Mail}
            type="email"
            placeholder="nama@email.com"
            autoComplete="email"
            {...register('email')}
          />
          {errors.email && <p className="text-xs text-error-text">{errors.email.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <IconInput
              id="password"
              icon={Lock}
              type={showPassword ? 'text' : 'password'}
              placeholder="Minimal 8 karakter"
              autoComplete="new-password"
              className="pr-10"
              {...register('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="text-xs text-error-text">{errors.password.message}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="referralCode">Kode ajakan (opsional)</Label>
          <div className="relative">
            <Gift className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="referralCode"
              placeholder="AK-..."
              autoComplete="off"
              className="h-11 pl-9"
              {...register('referralCode')}
            />
          </div>
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Membuat akun...
            </>
          ) : (
            'Daftar'
          )}
        </Button>

        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          Dengan mendaftar, kamu menyetujui{' '}
          <Link to="/syarat-ketentuan" className="font-medium text-primary hover:underline">
            Syarat &amp; Ketentuan
          </Link>{' '}
          dan{' '}
          <Link to="/kebijakan-privasi" className="font-medium text-primary hover:underline">
            Kebijakan Privasi
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  );
}
