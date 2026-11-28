import { memo, useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import type { RedemptionRecord, VoucherVerificationResponse } from '../types/cleanair';
import { isSafeExternalUrl } from '../utils/sanitize';
import { QrBadge } from './QrBadge';

interface IssuedVoucherCardProps {
  record: RedemptionRecord;
  onVerifyCode: (code: string) => Promise<VoucherVerificationResponse>;
}

export const IssuedVoucherCard = memo(function IssuedVoucherCard({
  record,
  onVerifyCode,
}: IssuedVoucherCardProps) {
  const [copied, setCopied] = useState(false);
  const [verifiedMsg, setVerifiedMsg] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const safePartnerUrl = isSafeExternalUrl(record.partnerUrl)
    ? record.partnerUrl
    : 'https://rewards.cleanair-action.org';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(record.code);
    } catch {
      // Fallback if clipboard API is unavailable in headless/http contexts
    }
    setCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const handleVerify = async () => {
    try {
      const res = await onVerifyCode(record.code);
      if (res.valid && res.voucher) {
        setVerifiedMsg(`Verified by server (${res.voucher.partnerName})`);
      } else {
        setVerifiedMsg('Code not recognized by server');
      }
    } catch {
      setVerifiedMsg('Verification unavailable offline');
    }
  };

  return (
    <div
      data-testid={`issued-voucher-${record.voucherId}`}
      className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center"
    >
      <QrBadge
        value={record.qrPayload}
        size={88}
        label={`QR code for ${record.voucherTitle} voucher ${record.code}`}
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-slate-900">{record.voucherTitle}</h4>
          <span className="text-xs font-semibold text-emerald-900">-{record.costPts} Pts</span>
        </div>
        <p className="text-xs text-slate-700">{record.partnerName}</p>
        <div className="flex flex-wrap items-center gap-2">
          <code
            data-testid="voucher-code-value"
            className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-900"
          >
            {record.code}
          </code>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            {copied ? (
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
            data-testid={`verify-voucher-btn-${record.code}`}
            onClick={() => void handleVerify()}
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
          <p data-testid="voucher-verified-msg" className="text-xs font-semibold text-emerald-900">
            {verifiedMsg}
          </p>
        )}
      </div>
    </div>
  );
});
