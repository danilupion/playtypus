import type { ReactNode } from 'react';

/** Next to a text, or in a button that has its own name: a reader skips them. */
const icon = (drawing: ReactNode) => () => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {drawing}
  </svg>
);

export const SoundOn = icon(
  <path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4zM16 9a4 4 0 0 1 0 6M18.800 6.500a8 8 0 0 1 0 11" />,
);
export const SoundOff = icon(
  <path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4zM16.500 9.500l5 5M21.500 9.500l-5 5" />,
);
export const Smile = icon(
  <>
    <circle cx="12" cy="12" r="9.500" />
    <path d="M7.500 13.500c1.200 2.200 2.700 3.200 4.500 3.200s3.300-1 4.500-3.200M8.500 8.800v.4M15.500 8.800v.4" />
  </>,
);
export const Lock = icon(
  <>
    <rect x="5" y="11" width="14" height="9" rx="2.500" fill="currentColor" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </>,
);
export const Globe = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M3.500 12h17M12 3c-5 5.500-5 12.500 0 18M12 3c5 5.500 5 12.500 0 18" />
  </>,
);
export const Phone = icon(
  <>
    <rect x="6.500" y="2.500" width="11" height="19" rx="3" />
    <path d="M11 18h2" />
  </>,
);
export const Close = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const More = icon(<path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="4" />);
export const Minus = icon(<path d="M6 12h12" />);
export const Plus = icon(<path d="M6 12h12M12 6v12" />);
export const Crown = icon(<path d="M4 8l4 4 4-7 4 7 4-4-2 10H6z" fill="currentColor" />);
