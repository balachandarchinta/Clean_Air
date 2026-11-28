import { memo, useEffect, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  ExternalLink,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { RedemptionRecord, WalletSnapshot } from '../types/cleanair';
import { isSafeExternalUrl } from '../utils/sanitize';
import { QrBadge } from './QrBadge';

interface RewardsPortalModalProps {
  open: boolean;
  wallet: WalletSnapshot;
  serverSynced: boolean;
  redeemingVoucherId: string | null;
  statusMessage: string | null;
  errorMessage: string | null;
  onClose: () => void;
  onRedeemVoucher: (voucherId: string) => Promise<RedemptionRecord | null>;
  onVerifyCode: (code: string) => Promise<{
    valid: boolean;
    voucher?: {
      code: string;
      voucherTitle: string;
      partnerName: string;
      costPts: number;
      redeemedAt: string;
    };
  }>;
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
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [verifiedCodes, setVerifiedCodes] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback if clipboard API blocked in headless/http context
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
  };

  const handleVerify = async (code: string) => {
    try {
      const res = await onVerifyCode(code);
      if (res.valid && res.voucher) {
        setVerifiedCodes((prev) => ({
          ...prev,
          [code]: `Verified by server (${res.voucher?.partnerName})`,
        }));
      } else {
        setVerifiedCodes((prev) => ({ ...prev, [code]: 'Code not recognized by server' }));
      }
    } catch {
      setVerifiedCodes((prev) => ({ ...prev, [code]: 'Verification unavailable offline' }));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rewards-portal-title"
        data-testid="rewards-portal-modal"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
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
                Redeem participation points for low-emission mobility and indoor-air protection vouchers.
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

          {/* Issued Vouchers with Crypto Code, QR Badge, Copy & Server Verify */}
          {wallet.redemptions.length > 0 && (
            <div data-testid="redeemed-vouchers-section" className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Your Issued Vouchers ({wallet.redemptions.length})
              </h3>
              {wallet.redemptions.map((rec) => {
                const safePartnerUrl = isSafeExternalUrl(rec.partnerUrl)
                  ? rec.partnerUrl
                  : 'https://rewards.cleanair-action.org';
                const verifiedMsg = verifiedCodes[rec.code];

                return (
                  <div
                    key={rec.id}
                    data-testid={`issued-voucher-${rec.voucherId}`}
                    className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center"
                  >
                    <QrBadge
                      value={rec.qrPayload}
                      size={88}
                      label={`QR code for ${rec.voucherTitle} voucher ${rec.code}`}
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{rec.voucherTitle}</h4>
                        <span className="text-xs font-semibold text-emerald-900">
                          -{rec.costPts} Pts
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">{rec.partnerName}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code
                          data-testid="voucher-code-value"
                          className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-900"
                        >
                          {rec.code}
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopy(rec.code)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                        >
                          {copiedCode === rec.code ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Copy Code</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          data-testid={`verify-voucher-btn-${rec.code}`}
                          onClick={() => void handleVerify(rec.code)}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Verify Code</span>
                        </button>
                        <a
                          href={safePartnerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                        >
                          <span>Partner Store</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                      {verifiedMsg && (
                        <p
                          data-testid="voucher-verified-msg"
                          className="text-xs font-semibold text-emerald-900"
                        >
                          {verifiedMsg}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-slate-600">{wallet.impactDisclosure}</p>
        </div>
      </div>
    </div>
  );
});
