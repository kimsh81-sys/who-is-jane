import { Link } from 'react-router-dom';
import { siteConfig } from '../config/site';

export function SiteFooter() {
  return (
    <footer className="mx-auto mt-6 max-w-4xl px-6 pb-10">
      <div className="flex flex-col items-center justify-between gap-4 border-t border-border py-8 text-sm text-muted-foreground sm:flex-row">
        <Link to="/" className="font-calligraphy text-lg text-foreground/90">
          {siteConfig.name}
        </Link>
        <nav className="flex items-center gap-6">
          <Link to="/cancel" className="underline underline-offset-4 transition-colors hover:text-foreground">
            예약 취소
          </Link>
          <Link to="/admin" className="underline underline-offset-4 transition-colors hover:text-foreground">
            관리자 페이지
          </Link>
        </nav>
      </div>
    </footer>
  );
}
