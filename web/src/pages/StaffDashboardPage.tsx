import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useStaffOperations } from '../hooks/useStaffOperations';
import { useToast } from '../hooks/useToast';
import { StaffHeader } from '../components/staff/StaffHeader';
import { FloorGridLive } from '../components/staff/FloorGridLive';
import { TimelineGantt } from '../components/staff/TimelineGantt';
import { ReservationQueue } from '../components/staff/ReservationQueue';
import { WalkInModal } from '../components/staff/WalkInModal';
import { TableActionDrawer } from '../components/staff/TableActionDrawer';
import { GuestDetailModal } from '../components/staff/GuestDetailModal';
import type { StaffTableState } from '../types/staff';

const STAFF_ROLES = new Set(['HOSTESS', 'MANAGER', 'SUPER_ADMIN']);

export function StaffDashboardPage() {
  const { authenticated, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { data, refetch, loading, error, seatGuest, markNoShow, completeSeating } =
    useStaffOperations();

  const [nowIso, setNowIso] = useState(() => new Date().toISOString());
  const [selectedTable, setSelectedTable] = useState<StaffTableState | null>(null);
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInTableId, setWalkInTableId] = useState<string | null>(null);
  const [guestId, setGuestId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const ticker = window.setInterval(() => setNowIso(new Date().toISOString()), 1000);
    return () => window.clearInterval(ticker);
  }, []);

  useEffect(() => {
    if (!authLoading && !authenticated) {
      navigate('/', { replace: true });
      return;
    }
    if (!authLoading && user && !STAFF_ROLES.has(user.role)) {
      navigate('/my-reservations', { replace: true });
    }
  }, [authLoading, authenticated, navigate, user]);

  const clockSkew = useMemo(() => {
    if (!data) return 0;
    return Date.parse(data.serverNow) - Date.now();
  }, [data]);

  const venueNowIso = useMemo(
    () => new Date(Date.now() + clockSkew).toISOString(),
    [clockSkew, nowIso],
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const runQueueAction = async (mutate: (id: string) => Promise<{ ok: boolean; message: string }>, id: string) => {
    const result = await mutate(id);
    toast(result.message, undefined, result.ok ? 'success' : 'error');
  };

  const openWalkIn = () => {
    setWalkInTableId(null);
    setWalkInOpen(true);
  };

  const openWalkInForTable = (tableId: string) => {
    setWalkInTableId(tableId);
    setSelectedTable(null);
    setWalkInOpen(true);
  };

  if (authLoading) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <span
          className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-ink"
          aria-hidden="true"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas">
      <div className="sticky top-16 z-30">
        <StaffHeader nowIso={venueNowIso} onWalkIn={openWalkIn} onRefresh={() => void handleRefresh()} refreshing={refreshing} />
      </div>

      <main className="mx-auto max-w-[1400px] space-y-5 px-4 py-5 sm:px-6">
        {error && data ? (
          <div className="rounded-2xl bg-amber-500/10 px-4 py-2.5 text-sm font-medium text-amber-800">
            Shapshot is stale — {error}
          </div>
        ) : null}
        {!data && loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <span
              className="h-9 w-9 animate-spin rounded-full border-2 border-line border-t-ink"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm text-ink-muted">Loading live operations…</p>
          </div>
        ) : !data && error ? (
          <div className="mx-auto max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-soft">
            <p className="text-lg font-semibold text-ink">Could not load the board</p>
            <p className="mt-1 text-sm text-ink-muted">{error}</p>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              className="mt-5 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-[#F5F5F7] transition-opacity hover:opacity-90"
            >
              Try again
            </button>
          </div>
        ) : null}

        {data ? (
          <>
            <div className="grid gap-5 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <FloorGridLive nowIso={venueNowIso} onSelectTable={setSelectedTable} />
              </div>
              <div className="lg:col-span-1">
                <ReservationQueue
                  nowIso={venueNowIso}
                  onSeat={(reservation) => void runQueueAction(seatGuest, reservation.id)}
                  onNoShow={(reservation) => void runQueueAction(markNoShow, reservation.id)}
                  onComplete={(reservation) => void runQueueAction(completeSeating, reservation.id)}
                  onOpenGuest={setGuestId}
                />
              </div>
            </div>

            <TimelineGantt nowIso={venueNowIso} onSelectTable={setSelectedTable} />
          </>
        ) : null}
      </main>

      <TableActionDrawer
        open={Boolean(selectedTable)}
        onClose={() => setSelectedTable(null)}
        table={selectedTable}
        onOpenGuest={setGuestId}
        onWalkInForTable={openWalkInForTable}
      />

      <WalkInModal open={walkInOpen} onClose={() => setWalkInOpen(false)} presetTableId={walkInTableId} />

      <GuestDetailModal open={Boolean(guestId)} onClose={() => setGuestId(null)} guestId={guestId} />
    </div>
  );
}