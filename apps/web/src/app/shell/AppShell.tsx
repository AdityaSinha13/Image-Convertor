import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { startSession } from '@/lib/session';
import { ToolFrame } from '@/features/studio/ToolFrame';
import { cn } from '@/lib/cn';
import { useMedia } from '@/lib/use-media';
import { notify, say } from '@/stores/notes';
import { openHeldFiles, useIntake } from '@/stores/intake';
import { useSettings } from '@/stores/settings';
import { titleOf, toolAt } from '../tools';
import { FileIntake } from './FileIntake';
import { MobileMenu, Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { useShortcuts } from './shortcuts';

let warned = false;

/** Everything around a screen: the menu, the top bar, search, and files arriving from anywhere. */
export function AppShell() {
  const { pathname } = useLocation();
  const tool = toolAt(pathname);
  const framed = !!tool?.milestone;
  const scroller = useRef<HTMLDivElement>(null);
  const phone = useMedia('(max-width: 640px)');
  const narrow = useMedia('(max-width: 1080px)');
  const folded = useSettings((s) => s.rail);
  const over = useIntake((s) => s.over);
  useShortcuts();

  useEffect(() => {
    void startSession().then((kind) => {
      // Pictures dropped on the home page before signing in
      openHeldFiles();
      if (kind !== 'other-tab' || warned) return;
      warned = true;
      notify('PixelVolt is already open in another tab, so images added here are not kept for next time.');
    });
  }, []);

  useEffect(() => {
    const name = tool ? titleOf(tool) : 'Not found';
    document.title = `${name} | PixelVolt`;
    scroller.current?.scrollTo(0, 0);
    say(name);
  }, [tool]);

  return (
    <div className="flex h-dvh overflow-hidden">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
        className="fixed top-3 left-3 z-80 -translate-y-20 rounded-md bg-foreground px-4 py-3 text-background focus:translate-y-0"
      >
        Skip to content
      </a>
      {phone ? <MobileMenu /> : <Sidebar rail={narrow || folded} canUnfold={!narrow} />}
      <div ref={scroller} className="@container/page flex flex-1 flex-col overflow-y-auto">
        <TopBar tool={tool} phone={phone} />
        <main
          id="main"
          tabIndex={-1}
          className={cn('flex w-full flex-1 flex-col', framed ? 'min-h-0' : 'mx-auto max-w-[1480px] p-3.5 sm:p-6')}
        >
          <ToolFrame tool={tool} />
          {!framed && (
            <div key={pathname} className="flex flex-1 animate-fade flex-col">
              <Outlet />
            </div>
          )}
        </main>
      </div>
      <FileIntake />
      {over && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-2xl border-2 border-dashed border-accent-foreground bg-accent/90 text-[22px] font-semibold text-accent-foreground"
        >
          Drop to add images
        </div>
      )}
    </div>
  );
}
