import { fileSize } from '@pixelvolt/image-engine';
import type { Interest } from '@pixelvolt/shared';
import { RefreshCw, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { appPath, WORKSPACES } from '@/app/tools';
import { DropZone } from '@/components/DropZone';
import { Thumb } from '@/components/Thumb';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { IconButton } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { many } from '@/lib/text';
import { useAccount } from '@/stores/account';
import { itemName, listItems, removeItems, useLibrary } from '@/stores/library';
import { queues } from '@/stores/queues';
import { useSettings } from '@/stores/settings';

/** Which workspace each interest points to. */
const LEADS_TO: Record<Interest, string> = {
  'image-editing': 'image-studio',
  'ai-enhancement': 'ai',
  'graphic-design': 'creative',
  '3d-modeling': '3d',
  automation: 'automation',
};
const greeting = (hour: number) =>
  hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

export function Dashboard() {
  const user = useAccount((s) => s.user);
  const first = new Set(user?.interests.map((i) => LEADS_TO[i]));
  // What the person came for goes first. The rest keeps its order.
  const workspaces = [...WORKSPACES.filter((w) => first.has(w.path)), ...WORKSPACES.filter((w) => !first.has(w.path))];
  return (
    <div className="grid gap-8">
      {user && (
        <p className="-mb-2 font-display text-[clamp(24px,3vw,34px)] leading-tight font-bold tracking-[-.03em]">
          {greeting(new Date().getHours())}, {user.fullName.split(' ')[0]}
        </p>
      )}
      <Card className="p-2.5">
        <DropZone
          title="Drop your images here"
          text="Drag, paste or browse. They open in your workspace, ready for any tool."
          className="min-h-[360px]"
        />
      </Card>
      <OpenImages />
      <div className="grid gap-7">
        {workspaces.map((w) => (
          <section key={w.name}>
            <h2 className="flex items-center gap-2.5 text-[15px]">
              <w.icon className="size-5 text-accent-foreground" />
              {w.name}
            </h2>
            <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-x-7 border-t">
              {w.tools.map((t) => (
                <li key={t.id}>
                  <Link to={appPath(t.path)} className="group flex min-h-16 items-center gap-3.5 border-b py-2">
                    <t.icon
                      className={cn(
                        'size-5 shrink-0',
                        t.milestone ? 'text-muted-foreground' : 'text-accent-foreground',
                      )}
                    />
                    <span className="grid text-sm leading-snug text-muted-foreground">
                      <b className="text-[15px] font-semibold text-foreground group-hover:text-accent-foreground">
                        {t.name}
                      </b>
                      {t.about}
                    </span>
                    {t.milestone && (
                      <span className="ml-auto shrink-0 text-[13px] text-muted-foreground">Not here yet</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function OpenImages() {
  const library = useLibrary();
  const navigate = useNavigate();
  const items = listItems(library);
  if (!items.length) return null;
  const usable = items.filter((i) => i.state !== 'bad');
  const reading = items.filter((i) => i.state === 'load').length;
  const convert = () => {
    queues.convert.add(usable.map((i) => i.id));
    void navigate(appPath('image-studio/convert'));
    if (useSettings.getState().auto) queues.convert.start();
  };
  return (
    <section className="grid gap-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h2>Your images</h2>
        <p className="text-muted-foreground">
          {many(items.length, 'image')}, {fileSize(items.reduce((s, i) => s + i.file.size, 0))}
          {reading > 0 && `, reading ${reading}`}
        </p>
        <span className="flex-1" />
        {usable.length > 0 && (
          <Button onClick={convert}>
            <RefreshCw /> Convert {usable.length === 1 ? 'it' : 'them'}
          </Button>
        )}
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2.5">
        {[...items].reverse().map((i) => (
          <li key={i.id} className="group relative overflow-hidden rounded-xl border bg-card [content-visibility:auto]">
            <Thumb item={i} className="aspect-square w-full rounded-none" />
            <p className="truncate px-2.5 pt-2 text-[13px] font-medium" title={itemName(i)}>
              {itemName(i)}
            </p>
            <p
              className={cn(
                'px-2.5 pb-2 text-[13px]',
                i.state === 'bad' ? 'text-destructive' : 'text-muted-foreground',
              )}
            >
              {i.state === 'bad' ? i.err : i.state === 'load' ? 'Reading' : `${i.kind}, ${fileSize(i.file.size)}`}
            </p>
            <IconButton
              label={`Remove ${itemName(i)}`}
              variant="outline"
              className="absolute top-1.5 right-1.5 size-9 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
              onClick={() => removeItems([i.id])}
            >
              <X />
            </IconButton>
          </li>
        ))}
      </ul>
    </section>
  );
}
