import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { useRef } from 'react';
import { Link, useLocation, useOutlet } from 'react-router';
import crystalPicture from '@/assets/home/crystal.webp';
import { LogoMark } from '@/components/Logo';
import { useAuthCrystal } from './stage';

const WORDS: Record<string, [string, string]> = {
  '/login': [
    'Welcome back to your creative universe.',
    'Sign in to continue creating, transforming and bringing your ideas to life.',
  ],
  '/register': ['Create your creative identity.', 'One account. Endless creative possibilities.'],
  '/verify-email': ['Check your inbox.', 'We’ve sent a verification code to your email address.'],
  '/forgot-password': ['Let’s get you back in.', 'Tell us your email address, and we will send you a link.'],
  '/reset-password': ['A fresh key.', 'Choose a password that you use nowhere else.'],
  '/welcome': ['It’s all yours.', 'A few quick choices, and your workspace is ready.'],
};

/** The stage that every account page shares. Only the form changes from one page to the next. */
export function AuthLayout() {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  useAuthCrystal(root, host, slot);
  const [title, text] = WORDS[pathname.replace(/\/+$/, '')] ?? ['', ''];
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.38, ease: [0.2, 0.8, 0.2, 1] }}>
      <div
        ref={root}
        className="group/stage night relative min-h-dvh overflow-x-clip bg-[var(--night)] text-foreground"
      >
        <div
          ref={host}
          className="fixed inset-0 bg-cover bg-center"
          style={{ backgroundImage: `radial-gradient(#07060f33, #07060fd9), url(${crystalPicture})` }}
        />
        <div className="relative grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(440px,520px)]">
          <div className="flex flex-col px-5 pt-4 sm:px-10 lg:sticky lg:top-0 lg:h-dvh lg:px-14 lg:py-9">
            <Link to="/" aria-label="PixelVolt home page" className="flex min-h-11 w-fit items-center gap-2.5">
              <LogoMark className="size-[30px]" />
              <span className="font-display text-[17px] leading-none font-bold tracking-[-.02em]">PixelVolt</span>
            </Link>
            <div ref={slot} aria-hidden className="h-[190px] lg:h-auto lg:flex-1" />
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10, transition: { duration: 0.16 } }}
                className="pb-6 max-lg:text-center lg:pb-3"
              >
                <h1 className="font-display text-[clamp(28px,4.3vw,64px)] leading-[1.02] font-[750] tracking-[-.035em] text-balance lg:max-w-[13ch]">
                  {title}
                </h1>
                <p className="mt-3 max-w-[46ch] text-[17px] leading-normal text-balance text-[#ded6f2] [text-shadow:0_1px_14px_#07060f] max-lg:mx-auto lg:mt-5">
                  {text}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flex p-0 lg:p-3.5">
            <main className="flex w-full flex-col justify-center rounded-t-[26px] border border-white/12 bg-[#0d0a1ccc] px-5 py-8 shadow-lift backdrop-blur-2xl backdrop-saturate-150 sm:px-11 max-lg:mx-auto max-lg:max-w-[600px] lg:rounded-[26px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={pathname}
                  initial={{ opacity: 0, x: 26 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -18, transition: { duration: 0.16 } }}
                >
                  {outlet}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
