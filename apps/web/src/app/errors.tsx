import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { Button } from '@/components/ui/button';

function Message({
  title,
  text,
  inside,
  children,
}: {
  title: string;
  text: string;
  inside?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`grid place-content-center justify-items-center gap-3 px-6 text-center ${inside ? 'py-24' : 'min-h-dvh'}`}
    >
      <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
      <p className="max-w-[46ch] text-muted-foreground">{text}</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}

/** Shown in place of a screen that failed. The rest of the app, and the open images, carry on. */
export function RouteError({ inside }: { inside?: boolean }) {
  const error = useRouteError();
  // A new version was published while this tab was open, so the old files are gone
  const outdated = error instanceof TypeError && /dynamically imported module|module script/i.test(error.message);
  useEffect(() => {
    if (!isRouteErrorResponse(error)) console.error(error);
  }, [error]);
  return (
    <Message
      inside={inside}
      title={outdated ? 'This part did not load' : 'This screen stopped working'}
      text={
        outdated
          ? 'You may be offline, or a newer version was published while this page was open. Reload to get it. Your open images are kept.'
          : 'Reload the page to try again. Your open images are kept.'
      }
    >
      <Button variant="default" onClick={() => location.reload()}>
        Reload
      </Button>
      <Button asChild>
        <Link to="/app">Go to the dashboard</Link>
      </Button>
    </Message>
  );
}

export const NotFound = ({ inside }: { inside?: boolean }) => (
  <Message inside={inside} title="Nothing at this address" text="Check the address, or start again from the dashboard.">
    <Button asChild variant="default">
      <Link to="/app">Go to the dashboard</Link>
    </Button>
    <Button asChild>
      <Link to="/">Go to the home page</Link>
    </Button>
  </Message>
);
