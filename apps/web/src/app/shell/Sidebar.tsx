import { ChevronDown, PanelLeft, ShieldCheck } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { LogoMark } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { setSettings, useSettings } from '@/stores/settings';
import { appPath, DASHBOARD, PERFORMANCE, SETTINGS, toolAt, workspaceOf, WORKSPACES, type Tool } from '../tools';
import { setMenu, useShell } from './ui';

const row =
  'flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left font-medium text-muted-foreground transition-colors duration-100 hover:bg-secondary hover:text-foreground';

function ToolLink({ tool, rail, nested }: { tool: Tool; rail: boolean; nested?: boolean }) {
  const link = (
    <NavLink
      to={appPath(tool.path)}
      end
      onClick={() => setMenu(false)}
      aria-label={rail ? tool.name : undefined}
      className={({ isActive }) =>
        cn(
          row,
          nested && !rail && 'min-h-10 gap-2 text-sm',
          rail && 'justify-center px-0',
          isActive && 'bg-accent text-accent-foreground hover:bg-accent hover:text-accent-foreground',
        )
      }
    >
      {(!nested || rail) && <tool.icon className="size-5 shrink-0 stroke-[1.7]" />}
      {!rail && <span className="truncate">{tool.name}</span>}
      {!rail && tool.milestone && (
        <span className="-mr-1 ml-auto shrink-0 text-xs font-normal text-muted-foreground">Soon</span>
      )}
    </NavLink>
  );
  return rail ? <Tooltip label={tool.name}>{link}</Tooltip> : link;
}

function Menu({ rail }: { rail: boolean }) {
  const current = toolAt(useLocation().pathname);
  const active = current && workspaceOf(current)?.name;
  // The workspace in use is open by itself. The person can open or close any of them.
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  return (
    <nav aria-label="Tools" className={cn('grid gap-0.5 py-1', rail ? 'px-2' : 'px-3')}>
      <ToolLink tool={DASHBOARD} rail={rail} />
      {WORKSPACES.map((w) => {
        const open = rail || (changed[w.name] ?? w.name === active);
        return (
          <div key={w.name} className={cn(rail && 'mt-1.5 border-t pt-1.5')}>
            {!rail && (
              <button
                type="button"
                aria-expanded={open}
                className={cn(row, w.name === active && 'text-foreground')}
                onClick={() => setChanged({ ...changed, [w.name]: !open })}
              >
                <w.icon className="size-5 shrink-0 stroke-[1.7]" />
                <span className="truncate">{w.name}</span>
                <ChevronDown className={cn('ml-auto size-4 transition-transform duration-200', open && 'rotate-180')} />
              </button>
            )}
            <div
              className={cn(
                'grid transition-[grid-template-rows,visibility] duration-250 ease-out-soft',
                open ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]',
              )}
            >
              <div className={cn('grid gap-0.5 overflow-hidden', !rail && 'ml-[22px] border-l pl-3')}>
                {w.tools.map((t) => (
                  <ToolLink key={t.id} tool={t} rail={rail} nested />
                ))}
              </div>
            </div>
          </div>
        );
      })}
      <div className="mt-2 border-t pt-2">
        <ToolLink tool={PERFORMANCE} rail={rail} />
        <ToolLink tool={SETTINGS} rail={rail} />
      </div>
    </nav>
  );
}

function Brand({ rail }: { rail: boolean }) {
  return (
    <Link
      to="/"
      aria-label="PixelVolt home page"
      className={cn('group flex h-16 shrink-0 items-center gap-2.5', rail ? 'justify-center' : 'px-5')}
    >
      <LogoMark className="transition-transform duration-280 ease-spring group-hover:-translate-y-0.5 group-hover:-rotate-6" />
      {!rail && <span className="font-display text-[17px] leading-none font-bold tracking-[-.02em]">PixelVolt</span>}
    </Link>
  );
}

const Local = () => (
  <p className="mt-auto flex gap-2 p-5 text-[13px] leading-snug text-muted-foreground">
    <ShieldCheck className="size-5 shrink-0 text-success" />
    Runs on this device. Images are never uploaded.
  </p>
);

export function Sidebar({ rail, canUnfold }: { rail: boolean; canUnfold: boolean }) {
  const folded = useSettings((s) => s.rail);
  return (
    <aside className={cn('flex shrink-0 flex-col overflow-y-auto border-r bg-card', rail ? 'w-16' : 'w-[248px]')}>
      <Brand rail={rail} />
      <Menu rail={rail} />
      {!rail && <Local />}
      {canUnfold && (
        <Tooltip label={folded ? 'Expand the menu' : 'Collapse the menu'}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={folded ? 'Expand the menu' : 'Collapse the menu'}
            className={cn('mb-3', rail ? 'mx-auto mt-auto' : 'ml-3')}
            onClick={() => setSettings({ rail: !folded })}
          >
            <PanelLeft />
          </Button>
        </Tooltip>
      )}
    </aside>
  );
}

/** On a phone the menu slides over the page. */
export function MobileMenu() {
  const open = useShell((s) => s.menu);
  return (
    <Dialog.Root open={open} onOpenChange={setMenu}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade bg-black/50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-40 flex w-[270px] animate-fade flex-col overflow-y-auto border-r bg-card outline-none"
        >
          <Dialog.Title className="sr-only">Menu</Dialog.Title>
          <Brand rail={false} />
          <Menu rail={false} />
          <Local />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
