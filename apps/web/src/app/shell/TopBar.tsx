import { Bell, CircleCheck, Menu, Moon, Plus, Search, Sun, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover } from '@/components/ui/popover';
import { IconButton } from '@/components/ui/tooltip';
import { ago } from '@/lib/text';
import { useMedia } from '@/lib/use-media';
import { pickFiles } from '@/stores/intake';
import { clearNotes, seenNotes, useNotes } from '@/stores/notes';
import { isDark, toggleTheme, useSettings } from '@/stores/settings';
import { titleOf, workspaceOf, type Tool } from '../tools';
import { AccountMenu } from './AccountMenu';
import { openSearch, setMenu, useShell } from './ui';

function Notifications() {
  const { list, unseen } = useNotes();
  const [open, setOpen] = useState(false);
  return (
    <Popover
      label="Notifications"
      onOpenChange={(o) => {
        setOpen(o);
        seenNotes();
      }}
      trigger={
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unseen && !open ? `Notifications, ${unseen} new` : 'Notifications'}
        >
          <Bell />
          {unseen > 0 && !open && <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-ember" />}
        </Button>
      }
    >
      <div className="flex min-h-14 items-center justify-between border-b px-4">
        <h2>Notifications</h2>
        {list.length > 0 && (
          <Button variant="link" onClick={clearNotes}>
            Clear
          </Button>
        )}
      </div>
      {list.length ? (
        <ul>
          {list.map((n) => (
            <li key={n.id} className="grid grid-cols-[20px_1fr] gap-x-3 border-b px-4 py-3 text-sm last:border-0">
              {n.bad ? (
                <TriangleAlert className="size-5 text-ember" />
              ) : (
                <CircleCheck className="size-5 text-success" />
              )}
              <span>{n.text}</span>
              <small className="col-start-2 text-[13px] text-muted-foreground">{ago(n.at)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-10 text-center text-muted-foreground">Nothing yet. Saves and problems show up here.</p>
      )}
    </Popover>
  );
}

export function ThemeButton() {
  useMedia('(prefers-color-scheme: dark)'); // redraws when the system theme changes
  const dark = isDark(useSettings((s) => s.theme));
  return (
    <IconButton label={`Switch to ${dark ? 'light' : 'dark'} theme`} onClick={toggleTheme}>
      {dark ? <Moon /> : <Sun />}
    </IconButton>
  );
}

export function TopBar({ tool, phone }: { tool: Tool | undefined; phone: boolean }) {
  const menu = useShell((s) => s.menu);
  const workspace = tool && workspaceOf(tool)?.name;
  const title = tool ? titleOf(tool) : 'Not found';
  return (
    <header className="sticky top-0 z-10 flex h-[58px] shrink-0 items-center gap-1 border-b bg-background/90 px-3.5 backdrop-blur-md sm:h-16 sm:px-6 @[760px]/page:gap-2">
      {phone && (
        <IconButton label="Menu" aria-expanded={menu} className="-ml-2.5" onClick={() => setMenu(true)}>
          <Menu />
        </IconButton>
      )}
      <div className="flex flex-1 items-baseline gap-2.5 overflow-hidden whitespace-nowrap">
        <h1 className="truncate font-display text-base leading-tight font-[650] tracking-[-.01em]">{title}</h1>
        {workspace && workspace !== title && (
          <span className="hidden text-sm text-muted-foreground @[760px]/page:inline">{workspace}</span>
        )}
      </div>
      <button
        type="button"
        onClick={openSearch}
        className="flex size-11 items-center justify-center gap-2.5 rounded-md text-sm text-muted-foreground hover:text-foreground @[760px]/page:h-10 @[760px]/page:w-[min(300px,32vw)] @[760px]/page:cursor-text @[760px]/page:justify-start @[760px]/page:border @[760px]/page:border-input @[760px]/page:bg-card @[760px]/page:px-3 @[760px]/page:hover:border-accent-foreground"
      >
        <Search className="size-5 @[760px]/page:size-[18px]" />
        <span className="sr-only flex-1 truncate text-left @[760px]/page:not-sr-only">Search tools and settings</span>
        <kbd
          aria-hidden
          className="hidden rounded-[5px] border px-1.5 font-sans text-xs @[760px]/page:inline pointer-coarse:hidden"
        >
          Ctrl K
        </kbd>
      </button>
      <Button
        onClick={() => pickFiles()}
        aria-label="Add images"
        className="max-[640px]:size-11 max-[640px]:p-0 @max-[760px]/page:size-11 @max-[760px]/page:p-0"
      >
        <Plus />
        <span className="hidden @[760px]/page:inline">Add images</span>
      </Button>
      <Notifications />
      <ThemeButton />
      <AccountMenu />
    </header>
  );
}
