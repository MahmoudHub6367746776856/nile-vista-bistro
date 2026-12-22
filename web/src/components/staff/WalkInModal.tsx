import { useEffect, useMemo, useState } from 'react';
import { UserPlus, Utensils } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useToast } from '../../hooks/useToast';
import { useStaffOperations } from '../../hooks/useStaffOperations';
import { LIVE_STATUS_META } from '../../utils/staffFormat';
import { cn } from '../lib/cn';

interface WalkInModalProps {
  open: boolean;
  onClose: () => void;
  presetTableId?: string | null;
}

export function WalkInModal({ open, onClose, presetTableId }: WalkInModalProps) {
  const { tables, zones, createWalkIn } = useStaffOperations();
  const { toast } = useToast();
  const [partySize, setPartySize] = useState(2);
  const [guestName, setGuestName] = useState('');
  const [phone, setPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [zoneId, setZoneId] = useState<string | undefined>(undefined);
  const [tableId, setTableId] = useState<string | undefined>(presetTableId ?? undefined);
  const [auto, setAuto] = useState<boolean>(!presetTableId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTableId(presetTableId ?? undefined);
      setAuto(!presetTableId);
      setError(null);
      setBusy(false);
    }
  }, [open, presetTableId]);

  const availableTables = useMemo(
    () =>
      tables
        .filter(
          (table) =>
            table.liveStatus === 'AVAILABLE' &&
            partySize >= table.minCapacity &&
            partySize <= table.maxCapacity &&
            (auto || zoneId === undefined || table.zoneId === zoneId) &&
            (tableId === undefined || table.id === tableId),
        )
        .sort((a, b) => a.maxCapacity - b.maxCapacity),
    [tables, partySize, zoneId, auto, tableId],
  );

  const suggestion = useMemo(
    () => (availableTables.length > 0 ? availableTables[0] : null),
    [availableTables],
  );

  const submit = async () => {
    if (!auto && !tableId) {
      setError('Choose a table or switch to auto-assign.');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await createWalkIn({
      partySize,
      guestName: guestName.trim() || undefined,
      phone: phone.trim() || undefined,
      specialRequests: specialRequests.trim() || undefined,
      zoneId: auto || zoneId === '' ? undefined : zoneId,
      tableId: auto ? undefined : tableId,
    });
    setBusy(false);
    if (result.ok) {
      toast(result.message, 'The table is locked and the guest is on the board.', 'success');
      onClose();
      setGuestName('');
      setPhone('');
      setSpecialRequests('');
    } else {
      setError(result.message);
      toast(result.message, undefined, 'error');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Seat a walk-in" eyebrow="Live operations" size="lg">
      <div className="space-y-5">
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Party size
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setPartySize(size);
                  if (tableId) setTableId(undefined);
                }}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold transition-colors',
                  partySize === size
                    ? 'bg-ink text-[#F5F5F7]'
                    : 'bg-paper text-ink-muted ring-1 ring-inset ring-line hover:text-ink',
                )}
              >
                {size}
              </button>
            ))}
          </div>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Guest name <span className="text-ink-faint">(optional)</span>
            </span>
            <input
              value={guestName}
              onChange={(event) => setGuestName(event.target.value)}
              placeholder="Walk-in Guest"
              className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition-shadow placeholder:text-ink-faint focus:border-azure focus:ring-2 focus:ring-azure/20"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Phone <span className="text-ink-faint">(optional)</span>
            </span>
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+20 …"
              className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition-shadow placeholder:text-ink-faint focus:border-azure focus:ring-2 focus:ring-azure/20"
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAuto((current) => !current);
              setTableId(undefined);
            }}
            className={cn(
              'flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors',
              auto ? 'bg-gold/15 text-[#8A6D1F]' : 'bg-paper text-ink-muted ring-1 ring-inset ring-line',
            )}
          >
            <Utensils className="h-3.5 w-3.5" />
            Auto-assign best table
          </button>
        </div>

        {!auto ? (
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Zone preference <span className="text-ink-faint">(optional)</span>
              </span>
              <select
                value={zoneId ?? ''}
                onChange={(event) => setZoneId(event.target.value || undefined)}
                className="w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition-shadow focus:border-azure focus:ring-2 focus:ring-azure/20"
              >
                <option value="">Any zone</option>
                {zones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                    {zone.isVip ? ' · VIP' : ''}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Choose a table
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableTables.length > 0 ? (
                  availableTables.map((table) => {
                    const meta = LIVE_STATUS_META[table.liveStatus];
                    const selected = tableId === table.id;
                    return (
                      <button
                        key={table.id}
                        type="button"
                        onClick={() => setTableId(table.id)}
                        className={cn(
                          'rounded-xl border px-3 py-2 text-xs font-semibold transition-all',
                          selected
                            ? 'border-ink bg-ink text-[#F5F5F7]'
                            : cn('hover:-translate-y-0.5 hover:shadow-soft', meta.border, meta.bg, meta.text),
                        )}
                      >
                        {table.tableNumber}
                        <span
                          className={cn(
                            'ml-1.5 text-[10px] font-medium',
                            selected ? 'text-white/70' : 'text-ink-muted',
                          )}
                        >
                          {table.minCapacity}–{table.maxCapacity}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <p className="text-xs text-ink-muted">
                    No {partySize}-seat tables are free in this zone right now.
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-gold/30 bg-gold/5 p-3.5">
            <p className="flex items-center gap-2 text-xs font-semibold text-[#8A6D1F]">
              <Utensils className="h-3.5 w-3.5" />
              Suggested table: {suggestion ? `${suggestion.tableNumber} (${suggestion.minCapacity}–${suggestion.maxCapacity} pax)` : 'none available'}
            </p>
            <p className="mt-1 text-[11px] text-[#8A6D1F]/80">
              We pick the smallest free table that fits {partySize} guest{partySize === 1 ? '' : 's'} and
              lock it immediately.
            </p>
          </div>
        )}

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Special requests <span className="text-ink-faint">(optional)</span>
          </span>
          <textarea
            value={specialRequests}
            onChange={(event) => setSpecialRequests(event.target.value)}
            rows={2}
            placeholder="Anniversary cake, window view…"
            className="w-full resize-none rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm text-ink outline-none transition-shadow placeholder:text-ink-faint focus:border-azure focus:ring-2 focus:ring-azure/20"
          />
        </label>

        {error ? (
          <p className="rounded-2xl bg-red-600/10 px-4 py-2.5 text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void submit()} loading={busy}>
            <UserPlus className="h-4 w-4" />
            Seat party
          </Button>
        </div>
      </div>
    </Modal>
  );
}