/* Written to match what this version really does. Whoever runs the site should read both, fill in the contact address
   (VITE_CONTACT_EMAIL) and have them checked before opening registration to the public. */
import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { LogoMark } from '@/components/Logo';

const CONTACT = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined) ?? '';
const UPDATED = '25 December 2026';

function Page({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | PixelVolt`;
    scrollTo(0, 0);
  }, [title]);
  return (
    <div className="mx-auto max-w-[720px] px-5 py-8 sm:py-12">
      <Link to="/" aria-label="PixelVolt home page" className="flex min-h-11 w-fit items-center gap-2.5">
        <LogoMark />
        <span className="font-display text-[17px] leading-none font-bold tracking-[-.02em]">PixelVolt</span>
      </Link>
      <main className="mt-10 grid gap-4 text-[16px] leading-relaxed [&_h2]:mt-5 [&_h2]:text-xl">
        <h1 className="font-display text-4xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted-foreground">Last changed on {UPDATED}</p>
        {children}
        <h2>Contact</h2>
        <p>
          {CONTACT ? (
            <>
              Write to{' '}
              <a className="text-accent-foreground underline underline-offset-[3px]" href={`mailto:${CONTACT}`}>
                {CONTACT}
              </a>
              .
            </>
          ) : (
            'Write to the person who runs this site.'
          )}
        </p>
      </main>
    </div>
  );
}

export const Terms = () => (
  <Page title="Terms">
    <h2>What PixelVolt is</h2>
    <p>
      PixelVolt is a set of tools for images, design and 3D that run in your browser. Version 3 is still being built, so
      parts of it will change.
    </p>
    <h2>Your account</h2>
    <p>
      Use your own email address and keep your password to yourself. You are responsible for what happens in your
      account. If you think someone else has used it, change your password and sign out your other devices.
    </p>
    <h2>Your work</h2>
    <p>What you make is yours. PixelVolt claims no rights to it. Only use images that you have the right to use.</p>
    <h2>What is not allowed</h2>
    <p>
      Do not break the law with PixelVolt, try to get into other people’s accounts, or overload the service on purpose.
      Accounts that do can be suspended.
    </p>
    <h2>No promise</h2>
    <p>
      PixelVolt comes as it is. Keep your own copies of important files. Platform rules, such as those for shop
      pictures, change often, so check them yourself before you upload.
    </p>
  </Page>
);

export const Privacy = () => (
  <Page title="Privacy Policy">
    <h2>Your images</h2>
    <p>
      The tools work on your device. They have no upload step, and your images, their names and what you do with them
      are not sent to PixelVolt. Open images are kept in this browser, in a place that belongs to your account, until
      you remove them or turn that off in Settings.
    </p>
    <h2>What your account holds</h2>
    <ul className="grid list-disc gap-1.5 pl-5">
      <li>Your name, your email address, and a profile picture if you add one.</li>
      <li>Your password as a one-way hash. Nobody can read the password from it.</li>
      <li>Your settings, export presets and the interests you picked.</li>
      <li>
        Where you are signed in: the kind of browser and system, the network address without its last part, and the
        times of signing in and last use.
      </li>
      <li>When you accepted these terms.</li>
    </ul>
    <h2>Cookies</h2>
    <p>
      One cookie keeps you signed in, and one connects this browser to a code you are waiting for. Both are needed for
      the account to work. There are no advertising or tracking cookies and no analytics.
    </p>
    <h2>Who else is involved</h2>
    <p>
      An email service delivers your codes and password links, so it sees your address and those emails. A hosting and a
      database company store the account data. Your information is not sold.
    </p>
    <h2>How long</h2>
    <p>
      An account whose address is never confirmed is removed after seven days. Codes, password links and old sessions
      are removed when they expire. The rest stays while you have an account. To have your account and its data removed,
      write to the address below.
    </p>
  </Page>
);
