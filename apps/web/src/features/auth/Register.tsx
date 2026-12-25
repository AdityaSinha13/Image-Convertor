import { emailField, fullNameField, passwordStrength, type PendingView } from '@pixelvolt/shared';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api, isApiError } from '@/lib/api';
import { setPending } from '@/stores/account';
import { Tick, useCarry } from './Login';
import { Alert, Form, link, Password, Problem, Submit, Text, useSend } from './parts';
import { usePieces } from './stage';
import { Strength } from './Strength';
import { usePageTitle } from './title';

const EMPTY = { fullName: '', email: '', password: '', confirmPassword: '' };
type Field = keyof typeof EMPTY;
const problemWith = (field: { safeParse(v: unknown): { error?: { issues: { message: string }[] } } }, value: string) =>
  field.safeParse(value).error?.issues[0].message ?? '';

export function Register() {
  usePageTitle('Create an account');
  const navigate = useNavigate();
  const carry = useCarry();
  const [form, setForm] = useState(EMPTY);
  const [terms, setTerms] = useState(false);
  /** A field complains only after the person has left it once, and from then on with every key. */
  const [left, setLeft] = useState<Partial<Record<Field | 'acceptTerms', boolean>>>({});
  const { busy, problem, fields, setFields, refused, refuse, send } = useSend();

  const judged = passwordStrength(form.password, [form.fullName, form.email.split('@')[0]]);
  const wrong: Record<Field | 'acceptTerms', string> = {
    fullName: problemWith(fullNameField, form.fullName),
    email: problemWith(emailField, form.email),
    password: judged.ok ? '' : judged.tip,
    confirmPassword: !form.confirmPassword
      ? 'Type the password once more.'
      : form.confirmPassword !== form.password
        ? 'The two passwords are different.'
        : '',
    acceptTerms: terms ? '' : 'Accept the terms and the privacy notice to continue.',
  };
  // The first shard is the person who is here. Each finished field brings another.
  usePieces([true, !wrong.fullName, !wrong.email, !wrong.password, !wrong.password && !wrong.confirmPassword, terms]);

  const field = (name: Field) => ({
    name,
    value: form[name],
    onChange: (value: string) => {
      setForm((f) => ({ ...f, [name]: value }));
      if (fields[name]) setFields({});
    },
    onBlur: () => form[name] && setLeft((l) => ({ ...l, [name]: true })),
    error: fields[name] || (left[name] ? wrong[name] : ''),
  });
  const submit = () => {
    if (Object.values(wrong).some(Boolean)) {
      setLeft({ fullName: true, email: true, password: true, confirmPassword: true, acceptTerms: true });
      return refuse();
    }
    void send(
      async () => {
        const { pending, sent } = await api.post<{ pending: PendingView; sent: boolean }>('/auth/register', {
          ...form,
          acceptTerms: terms,
        });
        setPending(pending);
        void navigate(carry('/verify-email'), { state: { unsent: !sent } });
      },
      (e) => {
        if (!isApiError(e, 'EMAIL_TAKEN')) return false;
        setFields({ email: e.message });
        refuse();
        return true;
      },
    );
  };
  const taken = !!fields.email && !wrong.email;
  return (
    <Form onSubmit={submit} refused={refused} className="gap-4">
      <Alert>{problem}</Alert>
      <Text
        label="Full name"
        autoComplete="name"
        placeholder="Asha Rao"
        good={!wrong.fullName}
        {...field('fullName')}
      />
      <Text
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        autoCapitalize="none"
        placeholder="name@example.com"
        {...field('email')}
        good={!wrong.email && !fields.email}
        error={
          taken ? (
            <>
              {fields.email}{' '}
              <Link to={carry('/login')} className={link}>
                Sign in instead
              </Link>
            </>
          ) : (
            field('email').error
          )
        }
      />
      <Password
        label="Password"
        autoComplete="new-password"
        {...field('password')}
        // The meter below says the same thing while the person types
        error={left.password && !form.password ? 'Choose a password.' : fields.password}
        aria-invalid={!!left.password && !judged.ok}
      />
      {form.password && <Strength judged={judged} />}
      <Password label="Confirm password" autoComplete="new-password" {...field('confirmPassword')} />
      <div>
        <Tick checked={terms} onChange={setTerms} invalid={left.acceptTerms && !terms}>
          I accept the{' '}
          <a href="/terms" target="_blank" rel="noreferrer" className={link}>
            Terms
          </a>{' '}
          and the{' '}
          <a href="/privacy" target="_blank" rel="noreferrer" className={link}>
            Privacy Policy
          </a>
        </Tick>
        <Problem>{left.acceptTerms ? wrong.acceptTerms : ''}</Problem>
      </div>
      <Submit busy={busy}>{busy ? 'Creating your account' : 'Create free account'}</Submit>
      <p className="text-center text-muted-foreground">
        Already have an account?{' '}
        <Link to={carry('/login')} className={link}>
          Sign in
        </Link>
      </p>
    </Form>
  );
}
