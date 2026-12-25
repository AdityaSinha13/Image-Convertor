import { passwordStrength } from '@pixelvolt/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Field } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api, isApiError } from '@/lib/api';
import { useAccount } from '@/stores/account';
import { notify } from '@/stores/notes';

const EMPTY = { currentPassword: '', password: '', confirmPassword: '' };

export function Security() {
  const user = useAccount((s) => s.user)!;
  const [form, setForm] = useState(EMPTY);
  const [wrong, setWrong] = useState<Partial<typeof EMPTY>>({});
  const [busy, setBusy] = useState(false);
  const judged = passwordStrength(form.password, [user.fullName, user.email.split('@')[0]]);

  const save = async () => {
    const found = {
      ...(!form.currentPassword && { currentPassword: 'Enter your current password.' }),
      ...(!judged.ok && { password: judged.tip }),
      ...(form.password !== form.confirmPassword && { confirmPassword: 'The two passwords are different.' }),
    };
    setWrong(found);
    if (Object.keys(found).length || busy) return;
    setBusy(true);
    try {
      await api.post('/auth/change-password', form);
      setForm(EMPTY);
      notify('Your password was changed. Other devices were signed out.');
    } catch (e) {
      if (isApiError(e) && Object.keys(e.fields).length) setWrong(e.fields);
      else notify(e instanceof Error ? e.message : 'The password was not changed.', { bad: true });
    } finally {
      setBusy(false);
    }
  };
  const field = (name: keyof typeof EMPTY, label: string, auto: string, hint?: string) => (
    <Field
      label={label}
      hint={
        wrong[name] ? (
          <span role="alert" className="text-destructive">
            {wrong[name]}
          </span>
        ) : (
          hint
        )
      }
    >
      {(id) => (
        <Input
          id={id}
          type="password"
          autoComplete={auto}
          value={form[name]}
          aria-invalid={!!wrong[name]}
          onChange={(e) => {
            setForm({ ...form, [name]: e.target.value });
            setWrong({ ...wrong, [name]: '' });
          }}
        />
      )}
    </Field>
  );
  return (
    <Card className="p-5 sm:p-6">
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <h2>Change your password</h2>
        {/* Password managers need to know which account this is */}
        <input type="email" name="email" autoComplete="username" value={user.email} readOnly hidden />
        {field('currentPassword', 'Current password', 'current-password')}
        {field(
          'password',
          'New password',
          'new-password',
          form.password ? `${judged.label}. ${judged.tip}` : 'At least 10 characters',
        )}
        {field('confirmPassword', 'Confirm new password', 'new-password')}
        <p className="text-sm text-muted-foreground">
          Your other devices are signed out, and you get an email about it.
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button type="submit" variant="default" disabled={busy}>
            {busy ? 'Saving' : 'Change password'}
          </Button>
          <Link to="/forgot-password" className="py-2.5 text-sm font-medium text-accent-foreground hover:underline">
            I forgot my current password
          </Link>
        </div>
      </form>
    </Card>
  );
}
