import Link from 'next/link';
import { FileTextIcon, LayoutGridIcon, PlusIcon, UserIcon } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { getInitials } from '@/lib/format';
import { cn } from '@/lib/utils';

const NAV_LINK_CLASS =
  'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-midnight transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

const ACTIVE_NAV_LINK_CLASS =
  'inline-flex items-center gap-1.5 rounded-full bg-midnight px-3 py-1.5 text-sm font-semibold text-sea-mist focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

export type HeaderSection = 'dashboard' | 'new-analysis' | 'account';

export function AppHeader({
  userName,
  active = 'dashboard',
}: {
  userName: string;
  active?: HeaderSection;
}) {
  const initials = getInitials(userName);

  return (
    <header className="flex w-full flex-wrap items-center justify-between gap-2 rounded-3xl bg-card/95 px-3 py-2.5 shadow-lg shadow-midnight/5 backdrop-blur sm:rounded-full sm:px-4">
      <div className="flex flex-wrap items-center gap-1 sm:gap-3">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 rounded-full px-1.5 py-1 text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-8 items-center justify-center rounded-xl bg-sea-green text-midnight">
            <FileTextIcon className="size-4" aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold">Resume Analyzer</span>
        </Link>
        <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1">
          <Link
            href="/dashboard"
            aria-current={active === 'dashboard' ? 'page' : undefined}
            className={active === 'dashboard' ? ACTIVE_NAV_LINK_CLASS : NAV_LINK_CLASS}
          >
            <LayoutGridIcon className="size-4" aria-hidden="true" />
            Dashboard
          </Link>
          <Link
            href="/submissions/new"
            aria-current={active === 'new-analysis' ? 'page' : undefined}
            className={active === 'new-analysis' ? ACTIVE_NAV_LINK_CLASS : NAV_LINK_CLASS}
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            New analysis
          </Link>
          <Link
            href="/account"
            aria-current={active === 'account' ? 'page' : undefined}
            className={active === 'account' ? ACTIVE_NAV_LINK_CLASS : NAV_LINK_CLASS}
          >
            <UserIcon className="size-4" aria-hidden="true" />
            Account
          </Link>
        </nav>
      </div>
      <div className="flex items-center gap-2">
        <Link
          href="/submissions/new"
          className={cn(
            buttonVariants({ size: 'lg' }),
            'h-9 rounded-full bg-primary px-4 font-semibold text-primary-foreground hover:bg-primary/90',
          )}
        >
          <PlusIcon className="size-4" aria-hidden="true" />
          New analysis
        </Link>
        <span
          className="flex size-9 items-center justify-center rounded-full bg-secondary font-mono text-xs font-semibold text-foreground"
          aria-label={`Signed in as ${userName}`}
          title={userName}
        >
          {initials}
        </span>
      </div>
    </header>
  );
}
