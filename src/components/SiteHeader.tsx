import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { siteConfig } from '../config/site';

export function SiteHeader({ right }: { right?: ReactNode }) {
  return (
    <header className="mx-auto flex max-w-4xl items-center justify-between gap-4 border-b border-border px-6 py-5">
      <Link to="/" className="font-calligraphy text-2xl leading-none text-foreground" aria-label={`${siteConfig.name} 홈`}>
        {siteConfig.name}
      </Link>
      {right ? <div className="flex items-center gap-4 text-sm">{right}</div> : null}
    </header>
  );
}
