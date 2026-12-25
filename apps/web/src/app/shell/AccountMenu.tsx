import { fileSize } from '@pixelvolt/image-engine';
import type { AccountStatus } from '@pixelvolt/shared';
import { HardDrive, LogOut } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/ui/button';
import { Popover } from '@/components/ui/popover';
import { Segments } from '@/components/ui/segments';
import { useDeviceStorage } from '@/lib/device-storage';
import { signOut, useAccount } from '@/stores/account';
import { notify } from '@/stores/notes';
import { setSettings, useSettings } from '@/stores/settings';
import { ACCOUNT_PAGES, appPath } from '../tools';

const STATUS: Record<AccountStatus, string> = {
  active: 'Verified account',
  pending_verification: 'Waiting for its code',
  suspended: 'Suspended',
  deleted: 'Deleted',
};

export const leave = (everywhere = false) =>
  signOut(everywhere).catch((e: unknown) =>
    notify(e instanceof Error ? e.message : 'Signing out did not work.', { bad: true }),
  );

export function AccountMenu() {
  const user = useAccount((s) => s.user);
  const [open, setOpen] = useState(false);
  if (!user) return null;
  return (
    <Popover
      label="Your account"
      open={open}
      onOpenChange={setOpen}
      trigger={
        <button type="button" className="relative grid size-11 shrink-0 place-items-center rounded-full">
          <Avatar user={user} />
          <span className="sr-only">Your account, {user.fullName}</span>
        </button>
      }
    >
      <Panel onGo={() => setOpen(false)} />
    </Popover>
  );
}

const row =
  'flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-[15px] font-medium hover:bg-secondary';

function Panel({ onGo }: { onGo(): void }) {
  const user = useAccount((s) => s.user);
  const theme = useSettings((s) => s.theme);
  const { data: storage } = useDeviceStorage();
  if (!user) return null;
  return (
    <>
      <div className="flex items-center gap-3 border-b p-4">
        <Avatar user={user} className="size-12 text-base" />
        <div className="leading-snug">
          <b className="block truncate font-semibold">{user.fullName}</b>
          <span className="block truncate text-sm text-muted-foreground">{user.email}</span>
          <span className="text-[13px] text-success">
            {STATUS[user.status]}
            {user.role !== 'user' && `, ${user.role}`}
          </span>
        </div>
      </div>
      <nav aria-label="Your account" className="p-2">
        {ACCOUNT_PAGES.map((p) => (
          <Link key={p.id} to={appPath(p.path)} onClick={onGo} className={row}>
            <p.icon className="size-5 stroke-[1.7] text-muted-foreground" />
            {p.name}
          </Link>
        ))}
      </nav>
      <div className="grid gap-3 border-t p-4">
        <Segments
          aria-label="Theme"
          value={theme}
          options={[
            ['system', 'System'],
            ['light', 'Light'],
            ['dark', 'Dark'],
          ]}
          onChange={(t) => setSettings({ theme: t })}
        />
        {storage && (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <HardDrive aria-hidden className="size-4" />
            {fileSize(storage.used)} used on this device
          </p>
        )}
      </div>
      <div className="border-t p-2">
        <Button
          variant="ghost"
          className="w-full justify-start px-3 text-foreground hover:bg-secondary"
          onClick={() => void leave()}
        >
          <LogOut /> Sign out
        </Button>
      </div>
    </>
  );
}
