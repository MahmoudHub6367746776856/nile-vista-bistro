import { BadgeCheck, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AvailableZone } from '../../types';
import { formatCairoDateLong } from '../../utils/format';
import { cn } from '../lib/cn';

export interface SearchFields {
  date: string;
  time: string;
  partySize: number;
  zoneId: string;
}

interface SearchBarProps {
  fields: SearchFields;
  onChange: (next: Partial<SearchFields>) => void;
  zones: AvailableZone[];
  loading: boolean;
  onSearch: () => void;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function addDaysIso(days: number): string {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return toIso(date.getFullYear(), date.getMonth(), date.getDate());
}

const TIME_OPTIONS = ['18:00', '18:30', '19:00', '20:30', '21:00'];
const BOOKING_HORIZON_DAYS = 20;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function zoneShortName(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('nile') || n.includes('river') || n.includes('terrace') || n.includes('outdoor')) {
    return 'Nile Terrace';
  }
  if (n.includes('vip') || n.includes('booth') || n.includes('lounge') || n.includes('private')) {
    return 'VIP Lounge';
  }
  if (n.includes('indoor') || n.includes('main') || n.includes('grand')) {
    return 'Indoor Main';
  }
  return name;
}

export function SearchBar({ fields, onChange, zones, loading, onSearch }: SearchBarProps) {
  const today = todayIso();
  const maxDate = addDaysIso(BOOKING_HORIZON_DAYS);

  const zoneLabels = useMemo(
    () => zones.map((zone) => ({ id: zone.zoneId, label: zoneShortName(zone.zoneName) })),
    [zones],
  );

  return (
    <div className="w-full rounded-[28px] bg-surface p-6 shadow-soft md:p-8">
      <div className="grid grid-cols-1 items-end gap-6 md:grid-cols-12">
        <div className="flex flex-col gap-2 md:col-span-3">
          <label className="flex items-center justify-between text-xs uppercase tracking-wider text-ink-faint">
            <span>Date</span>
            <CalendarDays className="h-4 w-4" />
          </label>
          <InlineDatePicker
            value={fields.date}
            today={today}
            maxDate={maxDate}
            onSelect={(date) => onChange({ date })}
          />
        </div>

        <div className="flex flex-col gap-2 md:col-span-3">
          <label className="text-xs uppercase tracking-wider text-ink-faint">Seating Zone</label>
          <div className="no-scrollbar flex h-11 items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => onChange({ zoneId: '' })}
              className={cn(
                'h-9 shrink-0 rounded-full px-3 text-xs font-medium transition-all',
                !fields.zoneId
                  ? 'bg-ink text-surface'
                  : 'bg-surface-container-low text-ink-muted hover:text-ink',
              )}
            >
              All
            </button>
            {zoneLabels.map((zone) => (
              <button
                key={zone.id}
                type="button"
                onClick={() => onChange({ zoneId: zone.id })}
                className={cn(
                  'h-9 shrink-0 rounded-full px-3 text-xs font-medium transition-all',
                  fields.zoneId === zone.id
                    ? 'bg-ink text-surface'
                    : 'bg-surface-container-low text-ink-muted hover:text-ink',
                )}
              >
                {zone.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 md:col-span-2">
          <label className="text-xs uppercase tracking-wider text-ink-faint">Party Size</label>
          <div className="flex h-11 items-center justify-between rounded-xl bg-surface-container-low px-3">
            <button
              type="button"
              aria-label="Decrease guests"
              onClick={() => onChange({ partySize: Math.max(1, fields.partySize - 1) })}
              disabled={fields.partySize <= 1}
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-ink">
              {fields.partySize} Guest{fields.partySize === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              aria-label="Increase guests"
              onClick={() => onChange({ partySize: Math.min(20, fields.partySize + 1) })}
              disabled={fields.partySize >= 20}
              className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 md:col-span-4">
          <label className="flex items-center justify-between text-xs uppercase tracking-wider text-ink-faint">
            <span>Preferred Time</span>
            <span className="text-xs font-medium text-primary">All Times ›</span>
          </label>
          <div className="no-scrollbar flex h-11 items-center gap-1.5 overflow-x-auto">
            {TIME_OPTIONS.map((time) => (
              <button
                key={time}
                type="button"
                onClick={() => onChange({ time })}
                className={cn(
                  'h-9 shrink-0 rounded-full px-3 text-xs transition-all',
                  time === fields.time
                    ? 'bg-ink font-semibold text-surface'
                    : 'bg-surface-container-low text-ink-muted hover:text-ink',
                )}
              >
                {time}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl bg-paper p-4 pt-5 sm:flex-row">
        <div className="flex items-center gap-3">
          <BadgeCheck className="h-5 w-5 shrink-0 text-azure" />
          <span className="text-sm text-ink">
            Guaranteed riverfront table allocation for bookings placed 48 hours in advance.
          </span>
        </div>
        <button
          type="button"
          onClick={onSearch}
          disabled={loading}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-azure px-8 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 sm:w-auto"
        >
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : null}
          {loading ? 'Checking live tables…' : 'Find Available Tables'}
        </button>
      </div>
    </div>
  );
}

interface InlineDatePickerProps {
  value: string;
  today: string;
  maxDate: string;
  onSelect: (date: string) => void;
}

function InlineDatePicker({ value, today, maxDate, onSelect }: InlineDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const [year, month] = today.split('-').map(Number);
    return new Date(year, month - 1, 1);
  });
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openCalendar = () => {
    const [year, month] = value.split('-').map(Number);
    if (value) setViewMonth(new Date(year, month - 1, 1));
    setOpen(true);
  };

  const selected = new Date(value);
  const selectedKey = `${selected.getFullYear()}-${selected.getMonth()}`;
  const viewKey = `${viewMonth.getFullYear()}-${viewMonth.getMonth()}`;

  const firstDay = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate();

  const minMonthKey = `${new Date(today).getFullYear()}-${new Date(today).getMonth()}`;
  const maxMonthKey = `${new Date(maxDate).getFullYear()}-${new Date(maxDate).getMonth()}`;

  const shiftMonth = (delta: number) => {
    setViewMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  };

  const cells: Array<number | null> = [
    ...Array.from({ length: startOffset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={openCalendar}
        className={cn(
          'flex h-11 w-full items-center justify-between rounded-xl bg-surface-container-low px-4 transition-colors hover:bg-surface-container',
          open ? 'ring-1 ring-inset ring-ink' : '',
        )}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="truncate text-sm font-semibold text-ink">{formatCairoDateLong(value)}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-ink-faint" />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Pick an evening"
          className="absolute left-0 top-full z-40 mt-2 w-[300px] rounded-3xl border border-line bg-surface p-4 shadow-elevated"
        >
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              disabled={viewKey <= minMonthKey}
              className="rounded-full p-1.5 text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="text-sm font-semibold text-ink">
              {MONTH_NAMES[viewMonth.getMonth()]} {viewMonth.getFullYear()}
            </p>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              disabled={viewKey >= maxMonthKey}
              className="rounded-full p-1.5 text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((weekday) => (
              <span key={weekday} className="pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
                {weekday}
              </span>
            ))}
            {cells.map((day, index) => {
              if (day === null) {
                return <span key={`blank-${index}`} />;
              }
              const iso = toIso(viewMonth.getFullYear(), viewMonth.getMonth(), day);
              const disabled = iso < today || iso > maxDate;
              const selectedDay = iso === value;
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSelect(iso);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex h-9 items-center justify-center rounded-xl text-sm font-medium transition-all',
                    selectedDay
                      ? 'bg-ink text-white'
                      : disabled
                        ? 'cursor-not-allowed text-ink/25'
                        : 'text-ink hover:bg-azure-soft hover:text-ink',
                    selectedKey === viewKey && iso === today ? 'ring-1 ring-azure ring-inset' : '',
                  )}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <p className="mt-3 border-t border-line pt-2.5 text-center text-[10px] uppercase tracking-widest text-ink-faint">
            Booking window · next {BOOKING_HORIZON_DAYS} days
          </p>
        </div>
      ) : null}
    </div>
  );
}