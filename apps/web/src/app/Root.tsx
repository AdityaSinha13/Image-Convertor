import { configure } from '@pixelvolt/image-engine';
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Outlet } from 'react-router';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useMedia } from '@/lib/use-media';
import { startAccount } from '@/stores/account';
import { useAnnouncer } from '@/stores/notes';
import { applyLook, useSettings, type Settings } from '@/stores/settings';
import { CommandSearch } from './shell/CommandSearch';
import { KeysDialog } from './shell/shortcuts';

const fromSettings = ({ svgSide, lanes }: Settings) => configure({ svgSide, lanes });

/* These follow the settings for as long as the page is open, so they do not belong to any component */
applyLook(useSettings.getState());
fromSettings(useSettings.getState());
useSettings.subscribe((s) => {
  applyLook(s);
  fromSettings(s);
});

startAccount();

const report = (e: Error) => console.error(e);

/** What every page shares: messages, tooltips, search, and one place for data that has to be waited for. */
export function Root() {
  const small = useMedia('(max-width: 960px)');
  const text = useAnnouncer((s) => s.text);
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: report }),
        mutationCache: new MutationCache({ onError: report }),
        defaultOptions: { queries: { refetchOnWindowFocus: false, retry: false } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <TooltipProvider delayDuration={300}>
        <Outlet />
        <CommandSearch />
        <KeysDialog />
        <Toaster top={small} />
        <div role="status" className="sr-only">
          {text}
        </div>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
