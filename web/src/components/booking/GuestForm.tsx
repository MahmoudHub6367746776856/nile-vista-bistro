import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  CalendarClock,
  ChefHat,
  Globe,
  Mail,
  PenLine,
  Phone,
  Ship,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import imgLamb from '../../assets/images/braised-lamb-shank.png';
import type { User } from '../../types';
import {
  DEPOSIT_PER_GUEST,
  depositTotalFor,
  formatSlotLong,
  normalizePhone,
} from '../../utils/format';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { cn } from '../lib/cn';

interface GuestContact {
  fullName: string;
  email: string;
  phone: string;
}

interface GuestFormProps {
  tableNumber: string;
  reservationTime: string;
  partySize: number;
  depositRequired: boolean;
  creating: boolean;
  creatingError: string | null;
  specialRequests: string;
  chips: string[];
  authenticated: boolean;
  user: User | null;
  onSpecialRequestsChange: (value: string) => void;
  onChipsChange: (chips: string[]) => void;
  onContactChange: (contact: GuestContact) => void;
  onSubmit: () => void;
  onBack: () => void;
  onRequestAuth: () => void;
}

const CHIP_OPTIONS = ['Anniversary', 'Birthday', 'Business Dinner', 'Window Seat', 'Gluten-Free'];
const SERVICE_LANGUAGES = ['English', 'Arabic', 'Français'];

export function GuestForm({
  tableNumber,
  reservationTime,
  partySize,
  depositRequired,
  creating,
  creatingError,
  specialRequests,
  chips,
  authenticated,
  user,
  onSpecialRequestsChange,
  onChipsChange,
  onContactChange,
  onSubmit,
  onBack,
  onRequestAuth,
}: GuestFormProps) {
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [language, setLanguage] = useState(SERVICE_LANGUAGES[0]!);

  const updateContact = (next: Partial<GuestContact>) => {
    const merged = { fullName, email, phone, ...next };
    onContactChange({ ...merged });
    if (next.fullName !== undefined) setFullName(next.fullName);
    if (next.email !== undefined) setEmail(next.email);
    if (next.phone !== undefined) setPhone(next.phone);
  };

  const toggleChip = (option: string) => {
    onChipsChange(chips.includes(option) ? chips.filter((chip) => chip !== option) : [...chips, option]);
  };

  const depositTotal = depositTotalFor(partySize);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 rounded-[28px] bg-surface p-5 shadow-soft ring-1 ring-control-gray sm:p-7 lg:col-span-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="section-eyebrow">Guest details</p>
            <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.01em] text-ink">
              Almost There, {user?.fullName.split(' ')[0] || 'Guest'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SummaryChip icon={<CalendarClock className="h-3.5 w-3.5" />}>{formatSlotLong(reservationTime)}</SummaryChip>
            <SummaryChip icon={<Users className="h-3.5 w-3.5" />}>
              {partySize} guest{partySize === 1 ? '' : 's'}
            </SummaryChip>
            <SummaryChip>Table {tableNumber}</SummaryChip>
          </div>
        </div>

        {authenticated && user ? (
          <div className="flex items-center gap-4 rounded-2xl border border-emerald-600/25 bg-emerald-500/[0.05] p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/15">
              <BadgeCheck className="h-5 w-5 text-emerald-700" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">
                Reserving as {user.fullName}
                {user.vipStatus ? (
                  <span className="ml-2 rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8A6D1F]">
                    VIP
                  </span>
                ) : null}
              </p>
              <p className="mt-0.5 truncate text-xs text-ink-muted">{user.email} · {user.phone}</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4 rounded-2xl border border-hold-border/35 bg-hold-fill p-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FDE6C8]">
              <UserRound className="h-5 w-5 text-[#B45309]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">You&rsquo;re almost there</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Sign in to lock your booking — your details carry over automatically.
              </p>
            </div>
            <Button size="sm" onClick={onRequestAuth}>
              Sign in
            </Button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Full name"
              value={fullName}
              disabled={authenticated}
              onChange={(event) => updateContact({ fullName: event.target.value })}
              placeholder="Sofia El-Masri"
              leftSlot={<UserRound className="h-4 w-4" />}
            />
          </div>
          <Input
            label="Email"
            type="email"
            value={email}
            disabled={authenticated}
            onChange={(event) => updateContact({ email: event.target.value })}
            placeholder="you@example.com"
            leftSlot={<Mail className="h-4 w-4" />}
          />
          <Input
            label="Phone number"
            type="tel"
            value={phone}
            disabled={authenticated}
            onChange={(event) => updateContact({ phone: normalizePhone(event.target.value) })}
            placeholder="+201000000000"
            leftSlot={<Phone className="h-4 w-4" />}
          />
        </div>

        <div>
          <label className="field-label" htmlFor="nvb-language">
            <Globe className="h-3.5 w-3.5" /> Language of service <span className="opacity-60">· optional</span>
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {SERVICE_LANGUAGES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setLanguage(option)}
                aria-pressed={language === option}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                  language === option
                    ? 'bg-ink text-white'
                    : 'border border-line bg-paper text-ink-muted hover:border-ink/30 hover:text-ink',
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label">
            <PenLine className="h-3.5 w-3.5" /> Occasion &amp; dietary
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {CHIP_OPTIONS.map((option) => {
              const active = chips.includes(option);
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => toggleChip(option)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                    active
                      ? 'bg-ink text-white'
                      : 'border border-line bg-paper text-ink-muted hover:border-ink/30 hover:text-ink',
                  )}
                  aria-pressed={active}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="nvb-requests">
            <PenLine className="h-3.5 w-3.5" /> Maître d&rsquo; notes <span className="opacity-60">· optional</span>
          </label>
          <textarea
            id="nvb-requests"
            value={specialRequests}
            onChange={(event) => onSpecialRequestsChange(event.target.value)}
            rows={3}
            maxLength={280}
            placeholder="Allergy notes, celebration details, quiet corner…"
            className="mt-2 w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm text-ink placeholder:text-ink-faint/60 focus:border-azure focus:outline-none focus:ring-2 focus:ring-azure/20"
          />
          <p className="mt-1.5 text-right text-[11px] tabular-nums text-ink-faint">{specialRequests.length}/280</p>
        </div>

        {depositRequired ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-50 p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Light deposit required
              </p>
              <p className="mt-1 text-sm font-semibold text-amber-900">
                ${DEPOSIT_PER_GUEST.toFixed(2)}/guest refundable deposit (${depositTotal.toFixed(2)} Total)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800/70">
                Collected by card at the next step — refunded in full if you cancel before 3 hours prior.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-600/25 bg-emerald-500/[0.05] p-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Confirmed without deposit
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                No card required. Your booking is confirmed the moment you submit.
              </p>
            </div>
          </div>
        )}

        {creatingError ? (
          <div className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/[0.06] p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <p className="text-sm text-red-700">{creatingError}</p>
          </div>
        ) : null}

        <div className="flex items-center gap-3 pt-1">
          <Button variant="ghost" onClick={onBack} disabled={creating}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <Button fullWidth size="lg" onClick={onSubmit} disabled={creating} loading={creating}>
            {authenticated
              ? depositRequired
                ? `Proceed to Confirmation & Deposit ($${depositTotal})`
                : 'Confirm My Reservation'
              : 'Sign in to reserve'}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-5 lg:col-span-5">
        <div className="relative overflow-hidden rounded-[28px] bg-surface p-5 shadow-soft ring-1 ring-control-gray">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-tertiary-fixed opacity-50 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-faint">
              Anchor course
            </span>
            <span className="rounded-full bg-tertiary/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-tertiary">
              Signature Omakase
            </span>
          </div>
          <div className="relative mt-3 flex items-end justify-between">
            <p className="text-[22px] font-semibold tracking-[-0.01em] text-ink">
              Braised Lamb Shank
              <span className="mt-1 block text-sm font-normal text-ink-muted">
                with Gold Leaf &amp; Egyptian Saffron Crisp
              </span>
            </p>
            <span className="ml-3 text-[28px] font-semibold tracking-tight text-tertiary">$48</span>
          </div>
          <div className="relative mt-4 overflow-hidden rounded-2xl bg-surface-container-low">
            <img
              src={imgLamb}
              alt="Braised lamb shank with gold leaf and saffron crisp"
              className="aspect-[16/9] w-full object-cover"
              onError={(e) => {
                const target = e.currentTarget as HTMLImageElement;
                const fallback = 'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=2069&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D';
                if (target.src !== fallback) target.src = fallback;
              }}
            />
            <span className="absolute bottom-2 left-2 rounded bg-ink/70 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
              Chef&rsquo;s Counter
            </span>
          </div>
        </div>

        <div className="rounded-[28px] bg-surface p-5 shadow-soft ring-1 ring-control-gray">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-ink-faint">
            Reservation Architecture
          </p>
          <dl className="mt-3 grid grid-cols-2 gap-y-4">
            <ArchRow label="Culinary Suite" value="Chef's Table Degustation" icon={<ChefHat className="h-4 w-4" />} />
            <ArchRow label="Curated Inclusions" value="Sommelier-Paired" icon={<ShieldCheck className="h-4 w-4" />} />
            <ArchRow label="Table Allocation" value={`Table ${tableNumber}`} icon={<Users className="h-4 w-4" />} />
            <ArchRow label="Est. Course Count" value="12 · Silent" icon={<CalendarClock className="h-4 w-4" />} />
          </dl>
        </div>

        <div className="rounded-[28px] border border-azure/25 bg-azure/[0.05] p-5">
          <div className="flex items-center gap-2 text-azure">
            <Ship className="h-4 w-4" />
            <p className="text-[10px] font-bold uppercase tracking-[0.2em]">
              Saturday leaves on a river cruise
            </p>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">
            The felucca departs every Saturday at 22:00 — finish your tasting, board quietly, and
            drift down from Zamalek to the Maadi lights.
          </p>
        </div>
      </div>
    </div>
  );
}

function ArchRow({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-container-low text-ink-muted">
        {icon}
      </span>
      <div>
        <dt className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-faint">{label}</dt>
        <dd className="mt-0.5 text-sm font-semibold text-ink">{value}</dd>
      </div>
    </div>
  );
}

function SummaryChip({ icon, children }: { icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-ink-muted ring-1 ring-inset ring-control-gray">
      {icon}
      {children}
    </span>
  );
}