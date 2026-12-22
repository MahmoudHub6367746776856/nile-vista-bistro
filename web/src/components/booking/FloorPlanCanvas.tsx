import { AnimatePresence, motion } from 'framer-motion';
import { Lock } from 'lucide-react';
import { useState } from 'react';
import type { FloorPlanTable, FloorPlanZone } from '../../types';
import { zoneShortName } from '../../utils/format';
import { cn } from '../lib/cn';

interface FloorPlanCanvasProps {
  floorPlan: FloorPlanZone[];
  partySize: number;
  selectedTableId: string | null;
  selectionLoading: boolean;
  heldRemaining?: string;
  onSelectTable: (table: FloorPlanTable) => void;
}

type FrameKind = 'riverfront' | 'indoor' | 'vip';

function frameKindFor(zoneName: string): FrameKind {
  const n = zoneName.toLowerCase();
  if (n.includes('vip') || n.includes('booth') || n.includes('lounge') || n.includes('private')) return 'vip';
  if (n.includes('nile') || n.includes('river') || n.includes('terrace') || n.includes('outdoor')) return 'riverfront';
  return 'indoor';
}

interface TableSpot {
  table: FloorPlanTable;
  frame: FrameKind;
}

function SeatDots({ kind, selected, state }: { kind: 'circle' | 'capsule' | 'suite'; selected: boolean; state: TableVisualState }) {
  const dotClass = cn(
    'h-1 w-1 rounded-full',
    selected ? 'bg-white/80' : state === 'held' ? 'bg-hold-border' : 'bg-ink/30',
  );
  if (kind === 'circle') {
    return (
      <span className="pointer-events-none absolute inset-0" aria-hidden="true">
        <span className={cn('absolute left-1/2 top-0.5 -translate-x-1/2', dotClass)} />
        <span className={cn('absolute bottom-0.5 left-1/2 -translate-x-1/2', dotClass)} />
        <span className={cn('absolute left-0.5 top-1/2 -translate-y-1/2', dotClass)} />
        <span className={cn('absolute right-0.5 top-1/2 -translate-y-1/2', dotClass)} />
      </span>
    );
  }
  if (kind === 'capsule') {
    return (
      <span className="pointer-events-none absolute inset-0" aria-hidden="true">
        <span className={cn('absolute left-1.5 top-1/2 -translate-y-1/2', dotClass)} />
        <span className={cn('absolute right-1.5 top-1/2 -translate-y-1/2', dotClass)} />
      </span>
    );
  }
  return (
    <span className="pointer-events-none absolute inset-0" aria-hidden="true">
      <span className={cn('absolute bottom-1 left-1/4', dotClass)} />
      <span className={cn('absolute bottom-1 left-1/2 -translate-x-1/2', dotClass)} />
      <span className={cn('absolute bottom-1 left-3/4 -translate-x-1/2', dotClass)} />
    </span>
  );
}

type TableVisualState = 'available' | 'selected' | 'held' | 'occupied';

function ChipFace({ spot, state }: { spot: TableSpot; state: TableVisualState }) {
  const kind: 'circle' | 'capsule' | 'suite' =
    spot.frame === 'vip'
      ? 'suite'
      : spot.table.maxCapacity <= 2
        ? 'circle'
        : 'capsule';

  return (
    <span className="relative flex items-center justify-center">
      {state === 'occupied' ? null : <SeatDots kind={kind} selected={state === 'selected'} state={state} />}
      <span
        className={cn(
          'flex items-center justify-center rounded-full transition-all',
          kind === 'circle' && 'h-[68px] w-[68px]',
          kind === 'capsule' && 'h-[64px] w-full rounded-2xl',
          kind === 'suite' && 'h-[72px] w-full rounded-2xl',
          state === 'available' && 'bg-surface text-ink ring-1 ring-control-gray hover:ring-ink/50',
          state === 'selected' && 'bg-ink text-surface shadow-elevated ring-1 ring-ink',
          state === 'held' && 'bg-hold-fill text-ink ring-1 ring-hold-border/70',
          state === 'occupied' && 'bg-surface-container-highest text-ink/30 ring-1 ring-control-gray',
        )}
      >
        {state === 'occupied' ? (
          <Lock className="h-4 w-4" />
        ) : (
          <span className="text-sm font-semibold tracking-tight">{spot.table.tableNumber}</span>
        )}
      </span>
    </span>
  );
}

function CapacityCaption({ spot, needsDeposit }: { spot: TableSpot; needsDeposit: boolean }) {
  return (
    <span className="mt-1.5 flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.12em] text-ink-faint">
      {spot.table.maxCapacity} Seats
      {needsDeposit ? <span className="text-tertiary">· ${spot.table.maxCapacity >= 6 || spot.frame === 'vip' ? 50 : 25}</span> : null}
    </span>
  );
}

function ZoneFrame({
  zone,
  ordinal,
  partySize,
  selectedTableId,
  heldRemaining,
  onSelect,
}: {
  zone: FloorPlanZone;
  ordinal: number;
  partySize: number;
  selectedTableId: string | null;
  heldRemaining?: string;
  onSelect: (table: FloorPlanTable) => void;
}) {
  const frame = frameKindFor(zone.zoneName);
  const available = zone.tables.filter((t) => t.status === 'AVAILABLE').length;
  const showsSuites = frame === 'vip';

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-2xl',
        frame === 'riverfront' && 'border border-azure/25',
        frame === 'indoor' && 'border border-control-gray bg-surface-container-low/50',
        frame === 'vip' && 'border border-gold/35 bg-gold/[0.04]',
      )}
      aria-label={`${zone.zoneName} seating zone`}
    >
      {frame === 'vip' ? (
        <span aria-hidden="true" className="absolute left-3 top-3 h-2 w-2 rounded-full bg-gold" />
      ) : null}
      {frame === 'vip' ? (
        <span aria-hidden="true" className="absolute right-3 top-3 h-2 w-2 rounded-full bg-gold" />
      ) : null}

      <div className="relative px-5 pb-4 pt-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-[9px] font-semibold uppercase tracking-[0.3em] text-ink-faint">
              Zone 0{ordinal}
            </span>
            <h3 className="mt-0.5 text-[15px] font-semibold tracking-[-0.01em] text-ink">
              {zoneShortName(zone.zoneName)}
            </h3>
            {zone.isVip ? (
              <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8A6D1F]">
                Signature
              </span>
            ) : null}
          </div>
          <span className="rounded-full bg-surface px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted ring-1 ring-inset ring-control-gray">
            {available}/{zone.tables.length} Available
          </span>
        </div>

        <div
          className={cn(
            'mt-4',
            showsSuites ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'grid grid-cols-2 gap-4 min-[420px]:grid-cols-3 lg:grid-cols-5',
          )}
        >
          {zone.tables.map((table) => {
            const isSelected = selectedTableId === table.id;
            const state: TableVisualState = isSelected
              ? 'selected'
              : table.status === 'HELD'
                ? 'held'
                : table.status === 'OCCUPIED'
                  ? 'occupied'
                  : 'available';
            const clickable = table.status === 'AVAILABLE' || isSelected;
            const needsDeposit = zone.isVip || partySize >= 6;
            const spot: TableSpot = { table, frame };

            return (
              <button
                key={table.id}
                type="button"
                disabled={!clickable}
                onClick={() => onSelect(table)}
                aria-label={
                  isSelected
                    ? `Table ${table.tableNumber} selected`
                    : table.status === 'AVAILABLE'
                      ? `Select table ${table.tableNumber}`
                      : `Table ${table.tableNumber} ${table.status.toLowerCase()}`
                }
                className={cn(
                  'relative flex flex-col items-center justify-start rounded-xl p-1 transition-opacity',
                  clickable ? 'cursor-pointer' : 'cursor-not-allowed',
                  table.status === 'OCCUPIED' && !isSelected ? 'opacity-70' : '',
                )}
              >
                {isSelected ? (
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="absolute -top-1 right-1 z-10 inline-flex items-center gap-1 rounded-full bg-hold-border px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.16em] text-white"
                  >
                    <span className="h-1 w-1 animate-pulse rounded-full bg-white" />
                    Active{heldRemaining ? ` · ${heldRemaining}` : ''}
                  </motion.span>
                ) : null}

                {state === 'held' ? (
                  <span className="absolute -top-1 right-1 z-10 inline-flex items-center gap-1 rounded-full bg-hold-fill px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.16em] text-[#9A3412] ring-1 ring-inset ring-hold-border/40">
                    <span className="h-1 w-1 animate-pulse rounded-full bg-hold-border" />
                    Held
                  </span>
                ) : null}

                <ChipFace spot={spot} state={state} />
                {state !== 'occupied' ? <CapacityCaption spot={spot} needsDeposit={needsDeposit} /> : null}
              </button>
            );
          })}

          {zone.tables.length === 0 ? (
            <p className="col-span-full rounded-xl border border-dashed border-line bg-surface/60 px-4 py-6 text-center text-xs text-ink-muted">
              No tables available in this salon right now.
            </p>
          ) : null}
        </div>
      </div>

      {frame === 'riverfront' ? (
        <div className="relative mt-1 h-9 overflow-hidden border-t border-azure/15 bg-gradient-to-b from-azure/[0.06] to-azure/20">
          <span className="absolute inset-0 opacity-60" aria-hidden="true" style={{ backgroundImage: 'radial-gradient(circle at 0 50%, rgba(0,113,227,0.18) 1px, transparent 1.4px)', backgroundSize: '14px 10px' }} />
          <span className="absolute inset-x-0 bottom-0 flex items-center justify-between px-5 pb-1 text-[8px] font-semibold uppercase tracking-[0.34em] text-azure">
            Nile Riverfront · Zamalek
            <span className="hidden sm:inline">Current Flow →</span>
          </span>
        </div>
      ) : null}
    </section>
  );
}

export function FloorPlanCanvas({
  floorPlan,
  partySize,
  selectedTableId,
  selectionLoading,
  heldRemaining,
  onSelectTable,
}: FloorPlanCanvasProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hasTables = floorPlan.some((zone) => zone.tables.length > 0);
  const seatsAvailable = floorPlan.reduce(
    (total, zone) => total + zone.tables.filter((table) => table.status === 'AVAILABLE').length,
    0,
  );

  return (
    <div className="w-full">
      <div className="overflow-hidden rounded-[28px] bg-surface shadow-soft ring-1 ring-control-gray">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-control-gray px-6 pb-4 pt-5">
          <div>
            <p className="section-eyebrow">Live salon allocation</p>
            <h2 className="mt-0.5 text-[20px] font-semibold tracking-[-0.01em] text-ink">
              Select Your Salon &amp; Table
            </h2>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <span className="rounded-full bg-primary-fixed px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
              Direct Riverfront · {seatsAvailable} live
            </span>
            <div className="flex items-center gap-3 pl-2 text-[10px] font-medium text-ink-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-surface ring-1 ring-control-gray" /> Available
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-ink" /> Selected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-hold-fill ring-1 ring-hold-border" /> Held
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-surface-container-highest ring-1 ring-control-gray" /> Occupied
              </span>
            </div>
          </div>
        </div>

        <div className="relative bg-surface-container-low/60 p-5">
          <div className="flex flex-col gap-5">
            {floorPlan.map((zone, ordinal) => (
              <motion.div
                key={zone.zoneId}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: ordinal * 0.06 }}
                onHoverStart={() => selectedTableId && setHoveredId(selectedTableId)}
                onHoverEnd={() => setHoveredId(null)}
              >
                <ZoneFrame
                  zone={zone}
                  ordinal={ordinal + 1}
                  partySize={partySize}
                  selectedTableId={selectedTableId}
                  heldRemaining={heldRemaining}
                  onSelect={onSelectTable}
                />
              </motion.div>
            ))}

            {!hasTables ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line bg-surface px-6 py-12 text-center">
                <p className="text-sm font-semibold text-ink">No matching tables for this party size</p>
                <p className="text-xs text-ink-muted">Try a different time, date, zone, or party size.</p>
              </div>
            ) : null}
          </div>

          <AnimatePresence>
            {hoveredId ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="pointer-events-none absolute right-4 top-4 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink shadow-soft"
              >
                Tap to hold · 10 min
              </motion.div>
            ) : null}
            {selectionLoading ? (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-surface/60 backdrop-blur-sm"
              >
                <div className="flex items-center gap-3 rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink shadow-soft">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Securing your table…
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-between border-t border-control-gray px-6 py-3.5 text-[9px] font-semibold uppercase tracking-[0.3em] text-ink-faint">
          <span className="flex items-center gap-2">
            <span className="h-1 w-6 bg-ink/40" />
            NVB · Floor Plan — 88&nbsp;m × 55&nbsp;m
          </span>
          <span className="flex items-center gap-2">
            Scale 1:400 · Az 45°
            <span className="h-1 w-6 bg-ink/40" />
          </span>
        </div>
      </div>
    </div>
  );
}