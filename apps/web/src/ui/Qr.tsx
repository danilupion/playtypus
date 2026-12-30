import { css, cx } from 'styled-system/css';
import { encode } from 'uqr';

/** A QR code of this text, always black on white with its margin, whatever the theme: phones have to read it. */
export const Qr = ({ text, className }: { text: string; className?: string }) => {
  const { data, size } = encode(text, { ecc: 'M', border: 2 });
  const path = data
    .flatMap((row, y) => row.flatMap((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : [])))
    .join('');
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={cx(css({ display: 'block', w: 'full', h: 'auto', bg: '#fff' }), className)}
    >
      <path d={path} fill="#120b2e" />
    </svg>
  );
};
