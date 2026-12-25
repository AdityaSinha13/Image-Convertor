import { fullNameField, type UserView } from '@pixelvolt/shared';
import { useMutation } from '@tanstack/react-query';
import { ImageUp, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Avatar } from '@/components/Avatar';
import { Field, Hint } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { setUser, useAccount } from '@/stores/account';
import { notify } from '@/stores/notes';
import { makeAvatar } from './avatar-picture';

type Answer = { user: UserView };
const tell = (e: Error) => notify(e.message, { bad: true });

export function Profile() {
  const user = useAccount((s) => s.user)!;
  const file = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(user.fullName);
  const [problem, setProblem] = useState('');
  const done = (text: string) => ({
    onSuccess: (a: Answer) => {
      setUser(a.user);
      notify(text);
    },
    onError: tell,
  });
  const rename = useMutation({
    mutationFn: (fullName: string) => api.patch<Answer>('/users/me', { fullName }),
    ...done('Your name was saved'),
  });
  const picture = useMutation({
    mutationFn: async (f: File) => api.put<Answer>('/users/me/avatar', await makeAvatar(f)),
    ...done('Your picture was saved'),
  });
  const noPicture = useMutation({
    mutationFn: () => api.delete<Answer>('/users/me/avatar'),
    ...done('Your picture was removed'),
  });
  const save = () => {
    const wrong = fullNameField.safeParse(name).error?.issues[0].message ?? '';
    setProblem(wrong);
    if (!wrong) rename.mutate(name);
  };
  const changed = name.trim() !== user.fullName;
  return (
    <Card className="grid gap-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar user={user} className="size-20 text-2xl" />
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => file.current?.click()} disabled={picture.isPending}>
              <ImageUp /> {picture.isPending ? 'Saving' : user.avatar ? 'Change picture' : 'Add a picture'}
            </Button>
            {user.avatar && (
              <Button variant="ghost" onClick={() => noPicture.mutate()} disabled={noPicture.isPending}>
                <Trash2 /> Remove
              </Button>
            )}
          </div>
          <Hint>It is cut to a small square here. Only that square is sent, and only you see it.</Hint>
        </div>
        <input
          ref={file}
          type="file"
          hidden
          aria-label="Profile picture"
          data-testid="avatar"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) picture.mutate(f);
          }}
        />
      </div>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field
          label="Full name"
          hint={
            problem && (
              <span role="alert" className="text-destructive">
                {problem}
              </span>
            )
          }
        >
          {(id) => (
            <Input
              id={id}
              autoComplete="name"
              maxLength={80}
              value={name}
              aria-invalid={!!problem}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <Field label="Email address" hint="You sign in with this address. Changing it comes in a later version.">
          {(id) => <Input id={id} value={user.email} readOnly className="text-muted-foreground" />}
        </Field>
        <Button type="submit" variant="default" disabled={!changed || rename.isPending} className="justify-self-start">
          {rename.isPending ? 'Saving' : 'Save name'}
        </Button>
      </form>
      <p className="border-t pt-4 text-sm text-muted-foreground">
        Member since{' '}
        {new Date(user.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
      </p>
    </Card>
  );
}
