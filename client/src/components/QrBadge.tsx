import { memo, useMemo } from 'react';

interface QrBadgeProps {
  value: string;
  size?: number;
  label?: string;
}

/**
 * Deterministic, offline-safe 21x21 QR-style verification matrix badge
 * derived from the cryptographically generated voucher code.
 */
export const QrBadge = memo(function QrBadge({
  value,
  size = 96,
  label = 'Voucher QR Badge',
}: QrBadgeProps) {
  const cells = useMemo(() => {
    const dim = 21;
    const grid: boolean[][] = Array.from({ length: dim }, () =>
      Array.from({ length: dim }, () => false)
    );

    const drawFinder = (top: number, left: number) => {
      for (let r = 0; r < 7; r += 1) {
        for (let c = 0; c < 7; c += 1) {
          const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
          const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          const row = grid[top + r];
          if (row) {
            row[left + c] = isOuter || isInner;
          }
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, dim - 7);
    drawFinder(dim - 7, 0);

    // Deterministic FNV-1a-like bit stream seeded by voucher value
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }

    for (let r = 0; r < dim; r += 1) {
      for (let c = 0; c < dim; c += 1) {
        const inTopLeft = r < 8 && c < 8;
        const inTopRight = r < 8 && c >= dim - 8;
        const inBottomLeft = r >= dim - 8 && c < 8;
        if (inTopLeft || inTopRight || inBottomLeft) continue;

        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        const row = grid[r];
        if (row) {
          row[c] = ((hash >>> 3) & 1) === 1;
        }
      }
    }

    return grid;
  }, [value]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 21 21"
      role="img"
      aria-label={label}
      className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5"
    >
      <rect width="21" height="21" fill="#ffffff" />
      {cells.map((row, r) =>
        row.map((filled, c) =>
          filled ? (
            <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#0f172a" />
          ) : null
        )
      )}
    </svg>
  );
});
