import type { Interest, UserView } from '@pixelvolt/shared';
import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Hint, SegmentField } from '@/components/fields';
import { Card } from '@/components/ui/card';
import { InterestPicker } from '@/features/welcome/Welcome';
import { api } from '@/lib/api';
import { setUser, useAccount } from '@/stores/account';
import { notify } from '@/stores/notes';
import { setSettings, useSettings } from '@/stores/settings';

export function Preferences() {
  const user = useAccount((s) => s.user)!;
  const theme = useSettings((s) => s.theme);
  const save = useMutation({
    mutationFn: (interests: Interest[]) => api.put<{ user: UserView }>('/users/me/interests', { interests }),
    onMutate: (interests) => setUser({ ...user, interests }),
    onSuccess: (a) => setUser(a.user),
    onError: (e: Error) => {
      setUser(user);
      notify(e.message, { bad: true });
    },
  });
  return (
    <Card className="grid gap-6 p-5 sm:p-6">
      <SegmentField
        label="Theme"
        value={theme}
        options={[
          ['system', 'System'],
          ['light', 'Light'],
          ['dark', 'Dark'],
        ]}
        onChange={(t) => setSettings({ theme: t })}
      />
      <section className="grid gap-3">
        <div>
          <h2 className="text-sm">What you use PixelVolt for</h2>
          <Hint>These workspaces come first on your dashboard.</Hint>
        </div>
        <InterestPicker value={user.interests} onChange={(v) => save.mutate(v)} />
      </section>
      <p className="border-t pt-4 text-sm text-muted-foreground">
        Accent colour, export defaults and shortcuts are in{' '}
        <Link to="/app/settings" className="font-medium text-accent-foreground hover:underline">
          Settings
        </Link>
        . They follow your account too.
      </p>
    </Card>
  );
}
