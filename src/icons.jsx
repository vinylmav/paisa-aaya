// One icon set, drawn here so nothing depends on the emoji font of the device.
// 24×24 grid, 1.8 stroke, currentColor — they inherit size and colour from CSS.

const paths = {
  mic: (
    <>
      <rect x="9" y="2.5" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21M9 21h6" />
    </>
  ),
  stop: <rect x="7" y="7" width="10" height="10" rx="2.5" fill="currentColor" stroke="none" />,
  speaker: (
    <>
      <path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6" />
      <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  phone: (
    <path d="M6.6 3.5h2.8l1.4 3.6-2 1.4a12.5 12.5 0 0 0 6.7 6.7l1.4-2 3.6 1.4v2.8a2 2 0 0 1-2.2 2A17.5 17.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z" />
  ),
  phoneDown: (
    <>
      <path d="M3 12.5a14 14 0 0 1 18 0" />
      <path d="M6.6 11.2 8 15l2.4-.8M17.4 11.2 16 15l-2.4-.8" />
      <path d="M12 20.5v-3" />
    </>
  ),
  keypad: (
    <>
      <circle cx="7" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="17" cy="6" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="7" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="17" cy="12" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="7" cy="18" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="12" cy="18" r="1.3" fill="currentColor" stroke="none" />
      <circle cx="17" cy="18" r="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" />
    </>
  ),
  menu: (
    <>
      <circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="19" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M4.5 12.5l4.5 4.5L19.5 6.5" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5.3l3.4 2" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3.8 2.8 20h18.4z" />
      <path d="M12 9.5v4.2" />
      <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  bank: (
    <>
      <path d="M3 9.6 12 4l9 5.6" />
      <path d="M5.5 9.6V18M10 9.6V18M14 9.6V18M18.5 9.6V18" />
      <path d="M3 20.5h18" />
    </>
  ),
  idCard: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
      <circle cx="8.5" cy="11.5" r="2" />
      <path d="M5.5 16.5c.7-1.6 1.7-2.4 3-2.4s2.3.8 3 2.4" />
      <path d="M14.5 10.5H19M14.5 14H19" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.2 19 6v5.7c0 4.3-2.9 7.3-7 9.1-4.1-1.8-7-4.8-7-9.1V6z" />
      <path d="M9 12l2.2 2.2L15.5 10" />
    </>
  ),
  share: (
    <>
      <path d="M12 3.5v11" />
      <path d="M8.5 7 12 3.5 15.5 7" />
      <path d="M5 13v5.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V13" />
    </>
  ),
  arrowRight: (
    <>
      <path d="M4 12h15" />
      <path d="M13.5 6.5 20 12l-6.5 5.5" />
    </>
  ),
  chevronDown: <path d="M6 9.5 12 15.5 18 9.5" />,
  refresh: (
    <>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" />
      <path d="M20 4v4.5h-4.5" />
    </>
  ),
  wifiOff: (
    <>
      <path d="M3 3l18 18" />
      <path d="M8.5 15.5a5 5 0 0 1 6.2.4" />
      <path d="M5.5 12a10 10 0 0 1 3-1.9M18.5 12a10 10 0 0 0-2.2-1.6" />
      <circle cx="12" cy="19" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="13" rx="3" />
      <path d="M3 10h18" />
      <circle cx="16.5" cy="14.5" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  rupee: <path d="M7 5h10M7 9.5h10M15.5 5c0 4-3 4.5-5.5 4.5L15.5 19" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
      <path d="M15.5 5.5H6.5a2 2 0 0 0-2 2v9" />
    </>
  ),
  bell: (
    <>
      <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10z" />
      <path d="M10 18.5a2 2 0 0 0 4 0" />
    </>
  ),
};

export function Icon({ name, size = 22, className = '', strokeWidth = 1.8 }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name] ?? paths.info}
    </svg>
  );
}

export const STATUS_ICON = {
  ok: 'check',
  wait: 'clock',
  bad: 'alert',
};
