import type { ReactNode } from 'react';

export type IconName =
  | 'home'
  | 'travel'
  | 'calendar'
  | 'notes'
  | 'bookmarks'
  | 'growth'
  | 'lifefolder'
  | 'arrow-right';

/** Decorative line icons; color comes from `currentColor`. */
const PATHS: Record<IconName, ReactNode> = {
  home: (
    <>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
    </>
  ),
  travel: (
    <>
      <path d="M21 3 3 10.5l6.5 2.5L12 20l9-17Z" />
      <path d="M9.5 13 21 3" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
    </>
  ),
  notes: (
    <>
      <path d="M6 3.5h8.5L18.5 7.5V20.5H6z" />
      <path d="M14 3.5v4.5h4.5M9 12h6M9 15.5h4" />
    </>
  ),
  bookmarks: <path d="M7 3.5h10V20.5l-5-3-5 3z" />,
  growth: (
    <>
      <path d="M4 17l5-5 4 3 7-8" />
      <path d="M16 7h4v4" />
    </>
  ),
  lifefolder: (
    <>
      <path d="M3.5 7.5V6A1.5 1.5 0 0 1 5 4.5h4l2 2h7.5A1.5 1.5 0 0 1 20 8v1" />
      <path d="M3.5 8h17.5l-2 11.5H5.5z" />
    </>
  ),
  'arrow-right': <path d="M5 12h14M13 6l6 6-6 6" />,
};

export interface IconProps {
  name: IconName;
  /** Pixel size of the square icon (default 18). */
  size?: number;
  className?: string;
}

export function Icon({ name, size = 18, className }: IconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
