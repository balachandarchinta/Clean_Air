import { memo, useEffect, useRef } from 'react';
import { Award, Lock, ShieldCheck, X } from 'lucide-react';
import type {
  RedemptionRecord,
  VoucherVerificationResponse,
  WalletSnapshot,
} from '../types/cleanair';
import { IssuedVoucherCard } from './IssuedVoucherCard';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.getAttribute('aria-hidden') !== 'true' &&
      !el.closest('[hidden]')
  );
}

interface RewardsPortalModalProps {
  open: boolean;
  wallet: WalletSnapshot;
  serverSynced: boolean;
  redeemingVoucherId: string | null;
  statusMessage: string | null;
  errorMessage: string | null;
  onClose: () => void;
  onRedeemVoucher: (voucherId: string) => Promise<RedemptionRecord | null>;
  onVerifyCode: (code: string) => Promise<VoucherVerificationResponse>;
}

export const RewardsPortalModal = memo(function RewardsPortalModal({
  open,
  wallet,
  serverSynced,
  redeemingVoucherId,
  statusMessage,
  errorMessage,
  onClose,
  onRedeemVoucher,
  onVerifyCode,
}: RewardsPortalModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const initialTarget = closeButtonRef.current ?? dialogRef.current;
    initialTarget?.focus();

    const handleFocusIn = (event: FocusEvent) => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      if (event.target instanceof Node && !dialog.contains(event.target)) {
        const focusables = getFocusableElements(dialog);
        (focusables[0] ?? dialog).focus();
      }
    };

    document.addEventListener('focusin', handleFocusIn);

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      if (previousFocused?.isConnected) {
        previousFocused.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const focusables = getFocusableElements(dialog);
        if (focusables.length === 0) {
          e.preventDefault();
          dialog.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) {
          e.preventDefault();
          dialog.focus();
          return;
        }
        const active = document.activeElement;

        if (e.shiftKey) {
          if (active === first || active === dialog || !dialog.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last || !dialog.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rewards-portal-title"
        data-testid="rewards-portal-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl focus:outline-none sm:rounded-3xl"
      >
        {/* Simulated External Portal SSO Address Bar */}
        <div className="border-b border-slate-200 bg-slate-900 px-4 py-2.5 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-slate-800 px-3 py-1.5 text-xs">
              <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span
                data-testid="sso-address-bar"
                className="truncate font-mono text-slate-200"
                title={wallet.ssoPortalUrl}
              >
                {wallet.ssoPortalUrl}
              </span>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              data-testid="close-rewards-modal-btn"
              onClick={onClose}
              aria-label="Close Eco-Rewards Portal"
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              HMAC-SHA256 Signed SSO Session · Server-Enforced Points Ledger
            </span>
            <span>{serverSynced ? 'Ledger Synced' : 'Offline Read-Only Mode'}</span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {/* Balance Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-emerald-800 to-teal-800 p-4 text-white">
            <div>
              <h2 id="rewards-portal-title" className="text-lg font-bold">
                CleanAir Eco-Rewards Portal
              </h2>
              <p className="mt-0.5 text-xs text-emerald-100">
                Redeem participation points for low-emission mobility and indoor-air protection
                vouchers.
              </p>
            </div>
            <div className="rounded-xl bg-white/15 px-4 py-2 text-right backdrop-blur-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-100">
                Verified Balance
              </p>
              <p data-testid="modal-balance-pts" className="text-2xl font-extrabold">
                {wallet.balancePts} Pts
              </p>
            </div>
          </div>

          {statusMessage && (
            <div
              role="status"
              data-testid="rewards-status-msg"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-950"
            >
              {statusMessage}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              data-testid="rewards-error-msg"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-950"
            >
              {errorMessage}
            </div>
          )}

          {/* Partner Voucher Catalog */}
          <div>
            <h3 className="text-sm font-bold text-slate-900">Partner Eco-Vouchers</h3>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {wallet.vouchers.map((voucher) => {
                const canAfford = wallet.balancePts >= voucher.costPts;
                const isRedeeming = redeemingVoucherId === voucher.id;

                return (
                  <article
                    key={voucher.id}
                    data-testid={`voucher-card-${voucher.id}`}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{voucher.title}</h4>
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-900">
                          {voucher.costPts} pts
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-slate-600">
                        {voucher.partnerName}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-700">
                        {voucher.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      data-testid={`redeem-voucher-${voucher.id}`}
                      disabled={!canAfford || isRedeeming || !serverSynced}
                      onClick={() => void onRedeemVoucher(voucher.id)}
                      className={`mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-1 ${
                        canAfford && serverSynced
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      <Award className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isRedeeming
                          ? 'Issuing secure code…'
                          : canAfford
                            ? `Redeem for ${voucher.costPts} Pts`
                            : `Need ${voucher.costPts - wallet.balancePts} more pts`}
                      </span>
                    </button>
                  </article>
                );
              })}
            </div>
          </div>

          {/* Issued Vouchers */}
          {wallet.redemptions.length > 0 && (
            <div data-testid="redeemed-vouchers-section" className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Your Issued Vouchers ({wallet.redemptions.length})
              </h3>
              {wallet.redemptions.map((rec) => (
                <IssuedVoucherCard key={rec.id} record={rec} onVerifyCode={onVerifyCode} />
              ))}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-slate-600">{wallet.impactDisclosure}</p>
        </div>
      </div>
    </div>
  );
});
