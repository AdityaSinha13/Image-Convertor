/* Who may see which page. The server checks the same things again for every request and for every page it hands out. */
import { LoaderCircle } from 'lucide-react';
import { Suspense, useEffect } from 'react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { LogoMark } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { ACCOUNTS, APP_URL } from '@/lib/edition';
import { checkSession, useAccount } from '@/stores/account';
import { ScreenSkeleton } from './ScreenSkeleton';

const Centre = ({ children }: { children: React.ReactNode }) => (
  <div className="night grid min-h-dvh place-content-center justify-items-center gap-4 bg-[var(--night)] px-6 text-center">
    {children}
  </div>
);

const Checking = () => (
  <Centre>
    <LogoMark className="size-14 animate-pulse" />
    <p role="status" className="text-muted-foreground">
      Opening your workspace
    </p>
  </Centre>
);

const Unreachable = () => (
  <Centre>
    <LogoMark className="size-14 opacity-60" />
    <h1 className="font-display text-2xl font-bold tracking-tight">PixelVolt cannot be reached</h1>
    <p className="max-w-[46ch] text-muted-foreground">
      Your connection may be down, or the server is starting. Nothing you saved is lost.
    </p>
    <Button
      variant="default"
      onClick={() => {
        useAccount.setState({ status: 'checking' });
        void checkSession();
      }}
    >
      Try again
    </Button>
  </Centre>
);

/** Only addresses inside the app are followed after signing in, so a link cannot send anyone elsewhere. */
export function safeNext(next: string | null): string {
  return next && /^\/(app|v2|welcome)(?=[/?#]|$)(?!.*[\\\s])/.test(next) ? next : '/app';
}

/** Sends the whole browser there when the address belongs to another part of the site. */
export function Go({ to }: { to: string }) {
  const outside = to.startsWith('/v2') || /^https?:/.test(to);
  useEffect(() => {
    if (outside) location.replace(to);
  }, [outside, to]);
  if (!outside) return <Navigate to={to} replace />;
  return (
    <Centre>
      <LoaderCircle className="size-7 animate-spin text-muted-foreground" />
    </Centre>
  );
}

/** Everything below it needs a signed-in person with a confirmed address. */
export function Protected() {
  const status = useAccount((s) => s.status);
  const ended = useAccount((s) => s.ended);
  const { pathname, search } = useLocation();
  if (APP_URL) return <Go to={APP_URL + pathname + search} />;
  if (ACCOUNTS) {
    if (status === 'checking') return <Checking />;
    if (status === 'unreachable') return <Unreachable />;
    if (status === 'guest') {
      // The browser's own address: when a screen was still on its way, the router has not caught up yet
      const next = location.pathname + location.search + location.hash;
      return (
        <Navigate
          to={`/login?${new URLSearchParams({ ...(next !== '/app' && { next }), ...(ended && { ended: '1' }) })}`}
          replace
        />
      );
    }
  }
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <Outlet />
    </Suspense>
  );
}

/** Signing in and registering make no sense for someone who is signed in. */
export function GuestOnly() {
  const status = useAccount((s) => s.status);
  const newcomer = useAccount((s) => s.user && !s.user.onboarded);
  const [query] = useSearchParams();
  const { pathname, search } = useLocation();
  if (APP_URL) return <Go to={APP_URL + pathname + search} />;
  if (!ACCOUNTS) return <Navigate to="/app" replace />;
  if (status === 'in') {
    const next = safeNext(query.get('next'));
    return <Go to={newcomer ? `/welcome${next === '/app' ? '' : `?${new URLSearchParams({ next })}`}` : next} />;
  }
  return <Outlet />;
}
