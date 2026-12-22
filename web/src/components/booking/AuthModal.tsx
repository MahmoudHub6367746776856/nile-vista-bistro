import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, Mail, Phone, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { normalizePhone } from '../../utils/format';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  initial?: { fullName?: string; email?: string; phone?: string };
}

const PHONE_RE = /^\+?[1-9][0-9]{7,14}$/;
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;

export function AuthModal({ open, onClose, onSuccess, initial }: AuthModalProps) {
  const { login, register } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
  });
  const [validation, setValidation] = useState<Record<string, string | null>>({
    email: null,
    phone: null,
    password: null,
  });

  useEffect(() => {
    if (!open || !initial) return;
    setForm((current) => ({
      ...current,
      fullName: initial.fullName ?? current.fullName,
      email: initial.email ?? current.email,
      phone: initial.phone ?? current.phone,
    }));
  }, [open, initial]);

  const switchMode = (next: 'login' | 'register') => {
    setMode(next);
    setValidation({ email: null, phone: null, password: null });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setValidation({ email: null, phone: null, password: null });

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setValidation((current) => ({ ...current, email: 'Enter a valid email address.' }));
      return;
    }
    if (form.password.length < 8) {
      setValidation((current) => ({ ...current, password: 'Password must be at least 8 characters.' }));
      return;
    }
    if (mode === 'register') {
      if (form.fullName.trim().length < 2) {
        toast('Your name is needed', 'Enter the name you wish to be addressed by.', 'error');
        return;
      }
      const normalizedPhone = normalizePhone(form.phone);
      if (!PHONE_RE.test(normalizedPhone)) {
        setValidation((current) => ({
          ...current,
          phone: 'Enter a valid phone number (8–15 digits, with optional +).',
        }));
        return;
      }
      if (!PASSWORD_RE.test(form.password)) {
        setValidation((current) => ({
          ...current,
          password: 'Password must contain at least one letter and one number.',
        }));
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email: form.email, password: form.password });
      } else {
        await register({
          fullName: form.fullName.trim(),
          email: form.email,
          phone: normalizePhone(form.phone),
          password: form.password,
        });
      }
      toast(mode === 'login' ? 'Welcome back' : 'Account created', `Signed in as ${form.email}.`, 'success');
      onSuccess?.();
      onClose();
    } catch (caught) {
      toast(
        mode === 'login' ? 'Unable to sign in' : 'Unable to create account',
        caught instanceof Error ? caught.message : 'Please check your details and try again.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="sm" labelledBy="auth-title">
      <div className="text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-gold/40 bg-gold/10">
          <Lock className="h-5 w-5 text-[#8A6D1F]" />
        </div>
        <h3 id="auth-title" className="mt-3 font-serif text-2xl text-ink">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </h3>
        <p className="mt-1 text-sm text-ink-muted">
          {mode === 'login'
            ? 'Sign in to reserve and manage your tables.'
            : 'One account for reservations, deposits and your guest profile.'}
        </p>
      </div>

      <div className="mt-5 flex rounded-full border border-line bg-paper p-1">
        {(['login', 'register'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => switchMode(tab)}
            className={`flex-1 rounded-full py-2 text-sm font-semibold transition-all ${
              mode === tab ? 'bg-ink text-white shadow-elevated' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {tab === 'login' ? 'Sign in' : 'Register'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4">
        <AnimatedField visible={mode === 'register'}>
          <label className="field-label" htmlFor="auth-name">Full name</label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              id="auth-name"
              value={form.fullName}
              onChange={(event) => setForm((current) => ({ ...current, fullName: event.target.value }))}
              placeholder="Sofia El-Masri"
              className="w-full rounded-2xl border border-line bg-paper py-3 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint/60 focus:border-azure focus:outline-none focus:ring-2 focus:ring-azure/20"
            />
          </div>
        </AnimatedField>

        <div>
          <label className="field-label" htmlFor="auth-email">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-line bg-paper py-3 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint/60 focus:border-azure focus:outline-none focus:ring-2 focus:ring-azure/20"
            />
          </div>
          {validation.email ? <ErrorHint message={validation.email} /> : null}
        </div>

        <AnimatedField visible={mode === 'register'}>
          <label className="field-label" htmlFor="auth-phone">Phone</label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              id="auth-phone"
              type="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={(event) => setForm((current) => ({ ...current, phone: normalizePhone(event.target.value) }))}
              placeholder="+201000000000"
              className="w-full rounded-2xl border border-line bg-paper py-3 pl-10 pr-4 text-sm text-ink placeholder:text-ink-faint/60 focus:border-azure focus:outline-none focus:ring-2 focus:ring-azure/20"
            />
          </div>
          {validation.phone ? <ErrorHint message={validation.phone} /> : null}
        </AnimatedField>

        <div>
          <label className="field-label" htmlFor="auth-password">Password</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={form.password}
              onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
              placeholder="At least 8 characters"
              className="w-full rounded-2xl border border-line bg-paper py-3 pl-10 pr-12 text-sm text-ink placeholder:text-ink-faint/60 focus:border-azure focus:outline-none focus:ring-2 focus:ring-azure/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-muted transition-colors hover:text-ink"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {validation.password ? <ErrorHint message={validation.password} /> : null}
        </div>

        <Button fullWidth size="lg" type="submit" loading={submitting}>
          {mode === 'login' ? 'Sign in' : 'Create account'}
        </Button>
      </form>
    </Modal>
  );
}

function AnimatedField({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  return (
    <motion.div
      initial={false}
      animate={{ height: visible ? 'auto' : 0, opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      className="overflow-hidden"
    >
      <div className="space-y-4">{children}</div>
    </motion.div>
  );
}

function ErrorHint({ message }: { message: string }) {
  return <p className="mt-1.5 text-xs text-red-700">{message}</p>;
}