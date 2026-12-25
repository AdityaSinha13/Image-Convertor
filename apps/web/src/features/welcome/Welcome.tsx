import type { Interest, UserView } from '@pixelvolt/shared';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  Box,
  Check,
  Crop,
  LoaderCircle,
  Monitor,
  Moon,
  Palette,
  Sparkles,
  Sun,
  Workflow,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { safeNext } from '@/app/guards';
import { LogoMark } from '@/components/Logo';
import { Submit } from '@/features/auth/parts';
import { flyThrough, usePieces } from '@/features/auth/stage';
import { usePageTitle } from '@/features/auth/title';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { setUser, useAccount } from '@/stores/account';
import { notify } from '@/stores/notes';
import { setSettings, useSettings, type Settings } from '@/stores/settings';

export const INTEREST_CHOICES: readonly (readonly [Interest, string, LucideIcon])[] = [
  ['image-editing', 'Image Editing', Crop],
  ['ai-enhancement', 'AI Enhancement', Sparkles],
  ['graphic-design', 'Graphic Design', Palette],
  ['3d-modeling', '3D Modeling', Box],
  ['automation', 'Automation', Workflow],
];
const THEMES: readonly (readonly [Settings['theme'], string, LucideIcon])[] = [
  ['dark', 'Dark', Moon],
  ['light', 'Light', Sun],
  ['system', 'System', Monitor],
];
const STEPS = 5;

export function Welcome() {
  usePageTitle('Welcome');
  const user = useAccount((s) => s.user)!;
  const theme = useSettings((s) => s.theme);
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState<Interest[]>(user.interests);
  const [busy, setBusy] = useState(false);
  const first = user.fullName.split(' ')[0];
  usePieces(
    Array.from({ length: 6 }, (_, i) => i <= step + (step === STEPS - 1 ? 1 : 0)),
    step === STEPS - 1,
  );

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const answer = await api.post<{ user: UserView }>('/users/me/onboarding', { interests });
      await flyThrough();
      setUser(answer.user);
    } catch (e) {
      // These steps are never in the way. They come up again at the next sign-in.
      notify(e instanceof Error ? e.message : 'Your choices were not saved.', { bad: true });
    }
    const next = safeNext(query.get('next'));
    if (next.startsWith('/v2')) location.assign(next);
    else void navigate(next, { replace: true });
  };

  const pages = [
    <>
      <LogoMark className="size-14" />
      <Title>{'Welcome to PixelVolt'}</Title>
      <p className="text-muted-foreground">
        Your address is confirmed and your account is ready. This takes less than a minute.
      </p>
    </>,
    <>
      <Title>{`Good to meet you, ${first}`}</Title>
      <p className="text-muted-foreground">PixelVolt is six workspaces that share one image library.</p>
      <ul className="grid gap-3 text-[15px] leading-snug">
        {[
          [
            'Your images stay with you',
            'Editing and converting run on this device. The tools never upload your pictures.',
          ],
          ['Your account follows you', 'Settings and presets are the same wherever you sign in.'],
          [
            'Everything saves itself',
            'Designs, 3D scenes and open images are kept in this browser until you remove them.',
          ],
        ].map(([name, text]) => (
          <li key={name} className="flex gap-3">
            <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
            <span className="text-muted-foreground">
              <b className="block font-semibold text-foreground">{name}</b>
              {text}
            </span>
          </li>
        ))}
      </ul>
    </>,
    <>
      <Title>{'What do you want to make?'}</Title>
      <p className="text-muted-foreground">Pick as many as you like. They come first on your dashboard.</p>
      <InterestPicker value={interests} onChange={setInterests} />
    </>,
    <>
      <Title>{'Choose your light'}</Title>
      <p className="text-muted-foreground">You can change it at any time with the T key.</p>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2.5">
        {THEMES.map(([value, name, Icon]) => (
          <label
            key={value}
            className={cn(
              'relative grid cursor-pointer justify-items-center gap-2 rounded-xl border py-5 text-[15px] font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
              theme === value ? 'border-volt bg-accent' : 'border-input hover:bg-white/5',
            )}
          >
            <input
              type="radio"
              name="theme"
              checked={theme === value}
              onChange={() => setSettings({ theme: value })}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            <Icon aria-hidden className="size-6 stroke-[1.7]" />
            {name}
          </label>
        ))}
      </div>
    </>,
    <>
      <Title>{`You’re all set, ${first}`}</Title>
      <p className="text-muted-foreground">Your dashboard is waiting. Drop in a picture to begin.</p>
    </>,
  ];
  const last = step === STEPS - 1;
  const optional = step === 2 || step === 3;
  return (
    <div className="grid gap-7">
      <div className="flex min-h-11 items-center gap-3">
        {step > 0 && !last && (
          <button
            type="button"
            aria-label="Back"
            onClick={() => setStep(step - 1)}
            className="-ml-3 grid size-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-5" />
          </button>
        )}
        <div role="img" aria-label={`Step ${step + 1} of ${STEPS}`} className="flex flex-1 gap-1.5">
          {pages.map((_, i) => (
            <i
              key={i}
              className={cn(
                'h-1 flex-1 rounded-full transition-colors duration-300',
                i <= step ? 'bg-volt' : 'bg-white/14',
              )}
            />
          ))}
        </div>
        {!last && (
          <button
            type="button"
            onClick={() => void finish()}
            className="min-h-11 px-1 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Skip all
          </button>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 22 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16, transition: { duration: 0.14 } }}
          className="grid min-h-[270px] content-start gap-4"
        >
          {pages[step]}
        </motion.div>
      </AnimatePresence>
      <Submit type="button" onClick={() => (last ? void finish() : setStep(step + 1))}>
        {busy && <LoaderCircle className="size-5 animate-spin" />}
        {last ? 'Open my dashboard' : optional && step === 2 && !interests.length ? 'Not now' : 'Continue'}
      </Submit>
    </div>
  );
}

/** Takes the focus when its step arrives, so a screen reader reads on from there. */
function Title({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <h2
      ref={heading}
      tabIndex={-1}
      className="font-display text-[28px] leading-tight font-bold tracking-[-.025em] outline-none"
    >
      {children}
    </h2>
  );
}

export const InterestPicker = ({ value, onChange }: { value: Interest[]; onChange(value: Interest[]): void }) => (
  <ul className="grid gap-2 sm:grid-cols-2">
    {INTEREST_CHOICES.map(([id, name, Icon]) => {
      const on = value.includes(id);
      return (
        <li key={id}>
          <button
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== id) : [...value, id])}
            className={cn(
              'flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 text-left text-[15px] font-medium transition-colors',
              on ? 'border-primary bg-accent text-accent-foreground' : 'border-input hover:bg-secondary',
            )}
          >
            <Icon aria-hidden className="size-5 shrink-0 stroke-[1.7]" />
            {name}
            {on && <Check aria-hidden className="ml-auto size-5" />}
          </button>
        </li>
      );
    })}
  </ul>
);
