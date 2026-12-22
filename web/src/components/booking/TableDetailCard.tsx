import { motion } from 'framer-motion';
import { Armchair, ArrowRight, Clock, MapPin, ShieldCheck, Users, Wine } from 'lucide-react';
import imgSeaBass from '../../assets/images/pan-seared-nile-sea-bass.png';
import type { FloorPlanTable, FloorPlanZone } from '../../types';
import {
  DEPOSIT_MIN_PARTY_SIZE,
  formatTimeOfSlot,
  zoneShortName,
} from '../../utils/format';
import { Button } from '../ui/Button';
import { cn } from '../lib/cn';

interface TableDetailCardProps {
  table: FloorPlanTable | null;
  zones: FloorPlanZone[];
  partySize: number;
  holding: boolean;
  heldFor?: string;
  reservationTime?: string;
  disabled?: boolean;
  onConfirm: (table: FloorPlanTable) => void;
  onClear: () => void;
}

export function TableDetailCard({
  table,
  zones,
  partySize,
  holding,
  heldFor,
  reservationTime,
  disabled,
  onConfirm,
  onClear,
}: TableDetailCardProps) {
  const zone = table
    ? zones.find((candidate) =>
        candidate.tables.some((candidateTable) => candidateTable.id === table?.id),
      )
    : undefined;
  const needsDeposit = (table ? zone?.isVip : false) || partySize >= DEPOSIT_MIN_PARTY_SIZE;
  const held = Boolean(heldFor);

  return (
    <div className="flex flex-col overflow-hidden rounded-[28px] bg-surface shadow-soft ring-1 ring-control-gray">
      <div className="flex items-center justify-between border-b border-control-gray px-5 py-4">
        <div>
          <p className="section-eyebrow">Your table</p>
          <h2 className="mt-0.5 text-lg font-semibold tracking-[-0.01em] text-ink">Table Selection</h2>
        </div>
        {held ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-hold-fill px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#9A3412] ring-1 ring-inset ring-hold-border/40">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-hold-border" />
            {heldFor}
          </span>
        ) : null}
      </div>

      <div className="flex-1 px-5 py-5">
        {table ? (
          <motion.div
            key={table.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-surface-container-low">
                <img
                  src={imgSeaBass}
                  alt="Pan-seared Nile sea bass with marsh samphire"
                  className="h-full w-full object-cover"
                  onError={(e) => {
                    const target = e.currentTarget as HTMLImageElement;
                    const fallback = 'https://images.unsplash.com/photo-1544025162-d76694265947?q=80&w=2069&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D';
                    if (target.src !== fallback) target.src = fallback;
                  }}
                />
                <span className="absolute bottom-1 left-1 rounded bg-ink/70 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                  Coastal
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                  Pan-Seared Sea Bass
                </p>
                <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-ink-faint">
                  Wild Upper Nile · Charred Leek · Marsh Samphire
                </p>
                <p className="mt-1.5 inline-flex rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold text-ink-muted ring-1 ring-inset ring-control-gray">
                  Table {table.tableNumber}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <SpecCell
                icon={<Users className="h-3.5 w-3.5" />}
                label="Party Size Allocation"
                value={`${partySize} Guests`}
                hint={`[1–${table.maxCapacity}] flow`}
              />
              <SpecCell
                icon={<MapPin className="h-3.5 w-3.5" />}
                label="Terrace Zone"
                value={zone ? zoneShortName(zone.zoneName) : 'Dining Room'}
                hint="Direct riverfront"
              />
              <SpecCell
                icon={<Clock className="h-3.5 w-3.5" />}
                label="Arrival Window"
                value={reservationTime ? formatTimeOfSlot(reservationTime) : '—'}
                hint="Check-in 15 min prior"
              />
              <SpecCell
                icon={<Armchair className="h-3.5 w-3.5" />}
                label="Seating Capacity"
                value={`${table.minCapacity}–${table.maxCapacity}`}
                hint="Exclusive salon"
              />
            </div>

            <div className="rounded-xl border border-control-gray p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink">
                  Curated Table Inclusions
                </p>
                <Wine className="h-4 w-4 text-ink-faint" />
              </div>
              <ul className="grid grid-cols-1 gap-2.5">
                <InclusionRow primary>Chef&rsquo;s Table Degustation</InclusionRow>
                <InclusionRow>Off-Menu Chef Specials</InclusionRow>
                <InclusionRow>Sommelier Pairings</InclusionRow>
                <InclusionRow>Anniversary Extra Dessert</InclusionRow>
              </ul>
            </div>

            <div
              className={cn(
                'flex items-start gap-3 rounded-xl border p-4',
                needsDeposit ? 'border-hold-border/40 bg-hold-fill' : 'border-emerald-600/25 bg-emerald-500/[0.05]',
              )}
            >
              <ShieldCheck
                className={cn('mt-0.5 h-4 w-4 shrink-0', needsDeposit ? 'text-[#9A3412]' : 'text-emerald-700')}
              />
              <div>
                <p
                  className={cn(
                    'text-xs font-semibold uppercase tracking-wider',
                    needsDeposit ? 'text-[#9A3412]' : 'text-emerald-700',
                  )}
                >
                  {needsDeposit ? 'Light Deposit Required' : 'No Deposit Required'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {needsDeposit
                    ? `A ${partySize >= DEPOSIT_MIN_PARTY_SIZE ? 'group' : 'vip'} booking deposits $25 per guest and is fully refundable until 3 hours before your booking.`
                    : 'Small parties are seated free. Show up, be welcomed, and enjoy the Nile breeze.'}
                </p>
              </div>
            </div>

            <Button
              fullWidth
              size="lg"
              onClick={() => onConfirm(table)}
              disabled={disabled}
              loading={holding}
            >
              {holding ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />{' '}
                  Contacting host
                </span>
              ) : (
                <>
                  Continue to Guest Details
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>

            <button
              type="button"
              onClick={onClear}
              className="mx-auto block text-xs font-medium text-ink-muted underline-offset-4 transition-colors hover:text-ink hover:underline"
            >
              Change Seating Zone
            </button>
          </motion.div>
        ) : (
          <EmptyDetail />
        )}
      </div>
    </div>
  );
}

function SpecCell({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border border-control-gray bg-paper p-3">
      <div className="flex items-center gap-1.5 text-ink-faint">
        {icon}
        <dt className="text-[10px] font-semibold uppercase tracking-wider">{label}</dt>
      </div>
      <dd className="mt-1.5 truncate text-[15px] font-semibold text-ink">{value}</dd>
      <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-ink-faint">{hint}</p>
    </div>
  );
}

function InclusionRow({ primary, children }: { primary?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 text-xs text-ink">
      <span
        className={cn(
          'flex h-4 w-4 shrink-0 items-center justify-center rounded-full',
          primary ? 'bg-gold/20' : 'bg-surface-container-low',
        )}
      >
        <span className={cn('h-1.5 w-1.5 rounded-full', primary ? 'bg-gold' : 'bg-ink/50')} />
      </span>
      <span className={cn(primary && 'font-semibold')}>{children}</span>
    </li>
  );
}

function EmptyDetail() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 py-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-paper">
        <Armchair className="h-6 w-6 text-ink-faint" />
      </div>
      <div>
        <p className="text-sm font-semibold text-ink">Awaiting Your Selection</p>
        <p className="mt-1 max-w-[230px] text-xs leading-relaxed text-ink-muted">
          Tap an available table on the map — holding it is automatic.
        </p>
      </div>
      <p className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-[11px] font-medium text-ink-muted ring-1 ring-inset ring-control-gray">
        Live availability · 10 min hold
      </p>
    </div>
  );
}