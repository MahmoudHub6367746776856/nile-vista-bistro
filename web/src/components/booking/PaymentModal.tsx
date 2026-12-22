import { motion } from 'framer-motion';
import { ArrowLeft, CreditCard, ExternalLink, Hourglass, RefreshCw, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type { CheckoutResult } from '../../types';
import { formatSlotShort } from '../../utils/format';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  amount: number;
  reservationTime: string;
  tableNumber: string;
  partySize: number;
  onDeposit: () => Promise<CheckoutResult>;
  onVerify: () => Promise<boolean>;
}

export function PaymentModal({
  open,
  onClose,
  amount,
  reservationTime,
  tableNumber,
  partySize,
  onDeposit,
  onVerify,
}: PaymentModalProps) {
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [depositing, setDepositing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [confirmedPaid, setConfirmedPaid] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const beginDeposit = async () => {
    setDepositing(true);
    setNotice(null);
    try {
      const result = await onDeposit();
      setCheckoutUrl(result.checkoutUrl);
      window.open(result.checkoutUrl, '_blank', 'noopener,noreferrer');
      setNotice(
        'Your secure payment page opened in a new tab. Complete it there, then return and verify.',
      );
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'Unable to start a secure checkout session.');
    } finally {
      setDepositing(false);
    }
  };

  const verifyPayment = async () => {
    setVerifying(true);
    setNotice(null);
    try {
      const paid = await onVerify();
      setConfirmedPaid(paid);
      if (!paid) {
        setNotice('We have not received your deposit yet. The payment page may still be open — complete it, then verify again.');
      }
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'Verification failed. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="md" labelledBy="payment-title">
      {confirmedPaid ? (
        <div className="flex flex-col items-center gap-5 py-6 text-center">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 240, damping: 18 }}
            className="flex h-20 w-20 items-center justify-center rounded-full border border-emerald-600/40 bg-emerald-500/10"
          >
            <ShieldCheck className="h-10 w-10 text-emerald-700" />
          </motion.div>
          <div>
            <h3 className="font-serif text-2xl text-ink">Deposit confirmed</h3>
            <p className="mt-2 text-sm text-ink-muted">
              Your table is officially reserved. Closing in a moment…
            </p>
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-5 rounded-2xl border border-hold-border/30 bg-hold-fill p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#9A3412]">
                  Deposit · Table {tableNumber}
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  {partySize} guest{partySize === 1 ? '' : 's'} · {formatSlotShort(reservationTime)}
                </p>
              </div>
              <p className="font-serif text-3xl text-ink">${amount.toFixed(2)}</p>
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Fully refundable up to 3 hours before your booking.
            </p>
          </div>

          {notice ? (
            <div className="mb-4 rounded-2xl border border-hold-border/35 bg-hold-fill p-3">
              <p className="flex items-start gap-2 text-xs leading-relaxed text-[#78350F]">
                <Hourglass className="mt-0.5 h-4 w-4 shrink-0" />
                {notice}
              </p>
            </div>
          ) : null}

          <div className="space-y-2.5">
            <Button fullWidth size="lg" onClick={beginDeposit} loading={depositing}>
              {checkoutUrl ? (
                <>
                  <ExternalLink className="h-4 w-4" /> Re-open payment page
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" /> Pay Deposit &amp; Confirm ${amount.toFixed(2)}
                </>
              )}
            </Button>
            <Button fullWidth variant="ghost" onClick={verifyPayment} loading={verifying}>
              <RefreshCw className="h-4 w-4" /> I've paid — verify deposit
            </Button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              setCheckoutUrl(null);
            }}
            className="mx-auto mt-4 flex items-center gap-1.5 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to booking (hold stays active)
          </button>
        </div>
      )}
    </Modal>
  );
}