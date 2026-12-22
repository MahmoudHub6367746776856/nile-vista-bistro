import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Map, Search, UserRound } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { reservationsApi } from '../../api/reservations';
import { useAuth } from '../../hooks/useAuth';
import { useAvailability } from '../../hooks/useAvailability';
import { useReservation } from '../../hooks/useReservation';
import { useTableHold } from '../../hooks/useTableHold';
import { useToast } from '../../hooks/useToast';
import type { FloorPlanTable, Reservation, SearchPayload } from '../../types';
import { depositTotalFor, reservationTimeIso } from '../../utils/format';
import { cn } from '../lib/cn';
import { AuthModal } from './AuthModal';
import { ConfirmationCard } from './ConfirmationCard';
import { FloorPlanCanvas } from './FloorPlanCanvas';
import { GuestForm } from './GuestForm';
import { PaymentModal } from './PaymentModal';
import { SearchBar, type SearchFields } from './SearchBar';
import { TableDetailCard } from './TableDetailCard';

type Step = 'search' | 'pick' | 'details' | 'done';

const STEP_ORDER: Step[] = ['search', 'pick', 'details', 'done'];

interface WizardDeps {
  initialDate: string;
}

export function BookingWizard({ initialDate }: WizardDeps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { authenticated, user } = useAuth();

  const [step, setStep] = useState<Step>('search');
  const [fields, setFields] = useState<SearchFields>({
    date: initialDate,
    time: '19:00',
    partySize: 2,
    zoneId: '',
  });
  const [payload, setPayload] = useState<SearchPayload | null>(null);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [specialRequests, setSpecialRequests] = useState('');
  const [chips, setChips] = useState<string[]>([]);
  const [contact, setContact] = useState({ fullName: '', email: '', phone: '' });
  const [authOpen, setAuthOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [created, setCreated] = useState<Reservation | null>(null);
  const [depositPaid, setDepositPaid] = useState(false);

  const availability = useAvailability(payload);

  const hold = useTableHold(
    useCallback(() => {
      setSelectedTableId(null);
      setStep('pick');
      if (payload) setPayload({ ...payload });
      toast('Your hold expired', 'That table was released. Please pick another table or time.', 'info');
    }, [payload, toast]),
  );

  const reservationFlow = useReservation();

  useEffect(() => {
    const resetToLanding = () => {
      setStep('search');
      hold.release();
      setSelectedTableId(null);
      setPaymentOpen(false);
      setAuthOpen(false);
      availability.refetch();
    };
    window.addEventListener('nvb:reset-wizard', resetToLanding);
    return () => window.removeEventListener('nvb:reset-wizard', resetToLanding);
  }, [availability, hold]);

  const zones = availability.zones;
  const floorPlan = availability.floorPlan;

  const allTables = useMemo(
    () =>
      floorPlan.flatMap((zone) =>
        zone.tables.map((table) => ({ table, zoneName: zone.zoneName, isVip: zone.isVip })),
      ),
    [floorPlan],
  );

  const selectedTable = useMemo(() => {
    if (!selectedTableId) return null;
    const match = allTables.find((entry) => entry.table.id === selectedTableId);
    return match ? match.table : null;
  }, [allTables, selectedTableId]);

  const selectedZone = useMemo(
    () => floorPlan.find((zone) => zone.tables.some((table) => table.id === selectedTableId)),
    [floorPlan, selectedTableId],
  );

  const reservationTime = useMemo(
    () => reservationTimeIso(fields.date, fields.time),
    [fields.date, fields.time],
  );

  const depositRequired = useMemo(
    () => Boolean(selectedZone?.isVip) || fields.partySize >= 6,
    [selectedZone, fields.partySize],
  );

  const buildPayload = useCallback((current: SearchFields): SearchPayload => {
    return {
      date: current.date,
      time: current.time,
      partySize: current.partySize,
      zoneId: current.zoneId || undefined,
    };
  }, []);

  const updateFields = useCallback(
    (next: Partial<SearchFields>) => {
      setFields((current) => {
        const merged = { ...current, ...next };
        setPayload(buildPayload(merged));
        setSelectedTableId(null);
        return merged;
      });
    },
    [buildPayload],
  );

  const goToPick = useCallback(() => {
    if (!fields.date || !fields.time) {
      toast('Pick an evening first', 'Choose a date and time to see live availability.', 'info');
      return;
    }
    hold.release();
    setSelectedTableId(null);
    setStep('pick');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [fields, hold, toast]);

  const goToGuestDetails = useCallback(() => {
    if (!hold.table) return;
    setStep('details');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [hold]);

  const handleSelectTable = useCallback(
    async (table: FloorPlanTable) => {
      if (hold.table?.id === table.id) {
        goToGuestDetails();
        return;
      }
      try {
        if (hold.table) hold.release();
        await hold.acquire(table, reservationTime, fields.partySize);
        setSelectedTableId(table.id);
        availability.refetch();
      } catch (caught) {
        toast(
          'That table is no longer available',
          caught instanceof Error ? caught.message : 'Please select another table.',
          'error',
        );
        hold.release();
        setSelectedTableId(null);
        availability.refetch();
      }
    },
    [hold, reservationTime, fields.partySize, availability, toast, goToGuestDetails],
  );

  const ensureAuth = useCallback(() => {
    if (!authenticated) {
      setAuthOpen(true);
      return false;
    }
    return true;
  }, [authenticated]);

  const submitReservation = useCallback(async () => {
    if (!ensureAuth()) return;
    if (!selectedTable || !hold.holdToken) return;

    const notes = [specialRequests.trim(), ...chips].filter(Boolean).join(', ');

    try {
      const reservation = await reservationFlow.create({
        tableId: selectedTable.id,
        reservationTime,
        partySize: fields.partySize,
        specialRequests: notes || undefined,
        holdToken: hold.holdToken,
      });
      hold.release();
      setCreated(reservation);

      if (reservation.depositRequired && !reservation.depositPaid) {
        setPaymentOpen(true);
      } else {
        setDepositPaid(false);
        setPaymentOpen(false);
        setStep('done');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (caught) {
      toast('Booking failed', caught instanceof Error ? caught.message : 'Please try again.', 'error');
      availability.refetch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, selectedTable, hold.holdToken, reservationTime, fields.partySize, specialRequests, chips, reservationFlow, toast, availability]);

  const finishConfirmed = useCallback(() => {
    setDepositPaid(true);
    setPaymentOpen(false);
    setStep('done');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const verifyDeposit = useCallback(async (): Promise<boolean> => {
    if (!created) return false;
    const receipt = await reservationsApi.receipt(created.id);
    const paid = receipt.deposit.paid || receipt.payment?.status === 'PAID';
    if (paid) finishConfirmed();
    return paid;
  }, [created, finishConfirmed]);

  const resetAll = useCallback(() => {
    setCreated(null);
    setDepositPaid(false);
    setSpecialRequests('');
    setChips([]);
    setContact({ fullName: '', email: '', phone: '' });
    setSelectedTableId(null);
    setPaymentOpen(false);
    setStep('search');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goBack = useCallback(() => {
    if (step === 'details') {
      hold.release();
      setSelectedTableId(null);
      setStep('pick');
      availability.refetch();
    } else if (step === 'pick') {
      hold.release();
      setSelectedTableId(null);
      setStep('search');
      availability.refetch();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [step, hold, availability]);

  return (
    <section className="mx-auto w-full max-w-7xl px-4 sm:px-6">
      <StepperBar current={step} />

      <AnimatePresence mode="wait">
        {step === 'search' ? (
          <motion.div
            key="search"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col items-center"
          >
            <SearchBar
              fields={fields}
              onChange={updateFields}
              zones={zones}
              loading={availability.loading}
              onSearch={goToPick}
            />
          </motion.div>
        ) : null}

        {step === 'pick' ? (
          <motion.div
            key="pick"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="space-y-5"
          >
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink-muted shadow-soft transition-colors hover:border-ink/30 hover:text-ink"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Adjust search
              </button>
              <p className="hidden text-xs font-medium text-ink-muted sm:block">
                Tap an available table — held for 10 minutes while you review it
              </p>
            </div>

            {availability.error ? (
              <div className="rounded-2xl border border-red-500/25 bg-red-500/[0.06] p-4 text-sm text-red-700">
                {availability.error}
              </div>
            ) : null}

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0">
                <FloorPlanCanvas
                  floorPlan={floorPlan}
                  partySize={fields.partySize}
                  selectedTableId={selectedTableId}
                  selectionLoading={hold.holding}
                  heldRemaining={hold.table ? hold.heldFor : undefined}
                  onSelectTable={(table) => void handleSelectTable(table)}
                />
              </div>

              <div className="min-w-0">
                <div className="lg:sticky lg:top-24">
                  <TableDetailCard
                    table={selectedTable}
                    zones={floorPlan}
                    partySize={fields.partySize}
                    holding={hold.holding}
                    heldFor={hold.table ? hold.heldFor : undefined}
                    reservationTime={reservationTime}
                    onConfirm={() => goToGuestDetails()}
                    onClear={() => {
                      hold.release();
                      setSelectedTableId(null);
                      availability.refetch();
                    }}
                  />
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {step === 'details' ? (
          <motion.div
            key="details"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="mx-auto max-w-6xl"
          >
            <GuestForm
              key={authenticated ? 'signed-in' : 'signed-out'}
              tableNumber={hold.table?.tableNumber ?? '—'}
              reservationTime={reservationTime}
              partySize={fields.partySize}
              depositRequired={depositRequired}
              creating={reservationFlow.creating}
              creatingError={reservationFlow.error}
              specialRequests={specialRequests}
              chips={chips}
              authenticated={authenticated}
              user={user}
              onSpecialRequestsChange={setSpecialRequests}
              onChipsChange={setChips}
              onContactChange={setContact}
              onSubmit={() => void submitReservation()}
              onBack={goBack}
              onRequestAuth={() => setAuthOpen(true)}
            />
          </motion.div>
        ) : null}

        {step === 'done' && created ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <ConfirmationCard
              reservation={created}
              depositPaid={depositPaid}
              onViewBookings={() => navigate('/my-reservations')}
              onStartOver={resetAll}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => setAuthOpen(false)}
        initial={!authenticated ? contact : undefined}
      />

      <PaymentModal
        open={paymentOpen}
        onClose={() => {
          setPaymentOpen(false);
          setStep('details');
        }}
        amount={depositTotalFor(fields.partySize)}
        reservationTime={reservationTime}
        tableNumber={created?.table.tableNumber ?? '—'}
        partySize={fields.partySize}
        onDeposit={() =>
          created
            ? reservationFlow.checkout(created.id)
            : Promise.reject(new Error('No reservation to pay for.'))
        }
        onVerify={verifyDeposit}
      />
    </section>
  );
}

function StepperBar({ current }: { current: Step }) {
  const steps: Array<{ key: Step; label: string; icon: typeof Search }> = [
    { key: 'search', label: 'Search', icon: Search },
    { key: 'pick', label: 'Floor plan', icon: Map },
    { key: 'details', label: 'Guest form', icon: UserRound },
    { key: 'done', label: 'Confirm', icon: Check },
  ];
  const currentIndex = STEP_ORDER.indexOf(current);

  return (
    <ol className="mb-8 flex items-center gap-2 sm:gap-3" aria-label="Booking progress">
      {steps.map((item, index) => {
        const Icon = item.icon;
        const active = index === currentIndex;
        const complete = index < currentIndex;
        return (
          <li key={item.key} className="flex flex-1 items-center gap-2 sm:gap-3">
            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all',
                complete
                  ? 'border-emerald-600/40 bg-emerald-500/10 text-emerald-700'
                  : active
                    ? 'border-ink bg-ink text-white shadow-elevated'
                    : 'border-line bg-surface text-ink-muted',
              )}
            >
              {complete ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
            </span>
            <span
              className={cn(
                'hidden text-xs font-semibold uppercase tracking-widest sm:block',
                active ? 'text-ink' : complete ? 'text-ink' : 'text-ink-muted',
              )}
            >
              {item.label}
            </span>
            {index < steps.length - 1 ? (
              <span className={cn('h-px flex-1', index < currentIndex ? 'bg-emerald-500/50' : 'bg-line')} />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}