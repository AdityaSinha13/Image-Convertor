import type { SessionView } from '@pixelvolt/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Laptop, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { leave } from '@/app/shell/AccountMenu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { ago, many } from '@/lib/text';
import { notify } from '@/stores/notes';

const KEY = ['sessions'];

export function Sessions() {
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const list = useQuery({
    queryKey: KEY,
    queryFn: async () => (await api.get<{ sessions: SessionView[] }>('/users/me/sessions')).sessions,
  });
  const again = () => void client.invalidateQueries({ queryKey: KEY });
  const options = { onSettled: again, onError: (e: Error) => notify(e.message, { bad: true }) };
  const end = useMutation({ mutationFn: (id: string) => api.delete(`/users/me/sessions/${id}`), ...options });
  const endOthers = useMutation({
    mutationFn: () => api.delete<{ ended: number }>('/users/me/sessions'),
    ...options,
    onSuccess: ({ ended }: { ended: number }) => notify(`${many(ended, 'other device')} signed out`),
  });
  return (
    <Card className="grid gap-4 p-5 sm:p-6">
      <div>
        <h2>Where you are signed in</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          If you do not recognise one, sign it out and change your password.
        </p>
      </div>
      {list.isPending && <Skeleton className="h-36" />}
      {list.isError && (
        <div className="flex flex-wrap items-center gap-3">
          <p>{list.error.message}</p>
          <Button onClick={again}>Try again</Button>
        </div>
      )}
      {list.data && (
        <ul>
          {list.data.map((s) => {
            const Icon = s.phone ? Smartphone : Laptop;
            return (
              <li key={s.id} className="flex min-h-[68px] items-center gap-3.5 border-t py-2.5">
                <Icon aria-hidden className="size-6 shrink-0 stroke-[1.6] text-muted-foreground" />
                <div className="flex-1 leading-snug">
                  <b className="font-medium">{s.device}</b>
                  <span className="block text-[13px] text-muted-foreground">
                    {s.current ? <span className="text-success">This device</span> : ago(Date.parse(s.lastSeenAt))},
                    network {s.network}, signed in{' '}
                    {new Date(s.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </span>
                </div>
                {!s.current && (
                  <Button aria-label={`Sign out ${s.device}`} disabled={end.isPending} onClick={() => end.mutate(s.id)}>
                    Sign out
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-4">
        {!!list.data && list.data.length > 1 && (
          <Button disabled={endOthers.isPending} onClick={() => endOthers.mutate()}>
            Sign out other devices
          </Button>
        )}
        <Button onClick={() => setAsking(true)}>Sign out everywhere</Button>
      </div>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Sign out everywhere?"
        text="Every device is signed out, and so is this one. Your images on this device stay for when you sign in again."
        yes="Sign out everywhere"
        onConfirm={() => void leave(true)}
      />
    </Card>
  );
}
