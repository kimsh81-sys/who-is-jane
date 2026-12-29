import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
};

export function ArrowDown(props: IconProps) {
  return (
    <svg {...base} width="18" height="18" {...props}>
      <path d="M12 5v14M19 12l-7 7-7-7" />
    </svg>
  );
}

export function ArrowUpRight(props: IconProps) {
  return (
    <svg {...base} width="15" height="15" {...props}>
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

export function Search(props: IconProps) {
  return (
    <svg {...base} width="16" height="16" {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function Check(props: IconProps) {
  return (
    <svg {...base} width="14" height="14" strokeWidth={2.2} {...props}>
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}

export function ChevronDown(props: IconProps) {
  return (
    <svg {...base} width="16" height="16" {...props}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function Download(props: IconProps) {
  return (
    <svg {...base} width="15" height="15" {...props}>
      <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
    </svg>
  );
}

export function Copy(props: IconProps) {
  return (
    <svg {...base} width="14" height="14" {...props}>
      <rect x="9" y="9" width="11" height="11" rx="1.5" />
      <path d="M5 15V5a1 1 0 0 1 1-1h10" />
    </svg>
  );
}

export function Ticket(props: IconProps) {
  return (
    <svg {...base} width="15" height="15" {...props}>
      <path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4Z" />
      <path d="M14 6v12" strokeDasharray="2 2.5" />
    </svg>
  );
}
