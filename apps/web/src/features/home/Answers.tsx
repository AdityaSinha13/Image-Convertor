import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { KeyList } from '@/app/shell/shortcuts';
import { Dialog } from '@/components/ui/dialog';
import { ACCOUNTS, GATED } from '@/lib/edition';

export type Question = 'keys' | 'privacy' | 'docs' | 'licences' | 'version';

const List = ({ items }: { items: string[] }) => (
  <ul className="grid list-disc gap-2 pl-5 marker:text-accent-foreground">
    {items.map((t) => (
      <li key={t}>{t}</li>
    ))}
  </ul>
);

const ANSWERS: Record<Question, { title: string; body: ReactNode }> = {
  keys: { title: 'Keyboard shortcuts', body: <KeyList /> },
  privacy: {
    title: 'Privacy',
    body: (
      <>
        <p>
          {GATED
            ? 'The tools work on your device. They have no upload step, and your images and their names are never sent anywhere. Your account holds your name, email address, settings and presets. There are no analytics.'
            : 'PixelVolt works on your device. It has no upload step, no account and no analytics, and it never sends your images or their names anywhere.'}
        </p>
        <p>The fonts and converters are part of the app, so it asks nothing of other companies while you use it.</p>
        <p>
          The images you have open are saved in this browser, so they are still there next time. You can turn that off,
          and erase them, under Settings. Clearing browser data removes them.
          {!GATED && ' Settings are saved the same way.'}
        </p>
        <p>If this copy is on a website, its host can see ordinary page visits, but not your images.</p>
        {ACCOUNTS && (
          <p>
            <Link to="/privacy" className="text-accent-foreground underline underline-offset-[3px]">
              Read the full Privacy Policy
            </Link>
          </p>
        )}
      </>
    ),
  },
  docs: {
    title: 'Documentation',
    body: (
      <>
        <h3 className="font-semibold">Start</h3>
        <p>
          {GATED && 'Create a free account and confirm your email address. '}Open the app, then drop in images, paste
          them, or choose a folder.
        </p>
        <h3 className="font-semibold">Find anything</h3>
        <p>Press Ctrl K, or Command K on a Mac, and type what you want to do, such as “convert to png”.</p>
        <h3 className="font-semibold">Good to know</h3>
        <List items={['Animated GIF and WebP files open as their first frame.', 'Colour is sRGB. There is no CMYK.']} />
      </>
    ),
  },
  licences: {
    title: 'Libraries and licences',
    body: (
      <>
        <List
          items={[
            'React, React Router, Radix, Framer Motion, Zod, Tailwind CSS, Zustand, TanStack Query, cmdk, Sonner, utif2, pako, upng-js, gifenc: MIT',
            'jSquash AVIF and WebP, Dexie: Apache-2.0',
            'heic-to with libheif: LGPL-3.0',
            'GSAP: standard no-charge licence',
            'Lucide icons: ISC',
            'Archivo and Geist: SIL Open Font License',
          ]}
        />
        <p className="text-[13px] text-muted-foreground">
          The LGPL and GSAP licences have conditions if you sell or redistribute the app.
        </p>
        <a
          className="justify-self-start text-accent-foreground underline underline-offset-[3px]"
          href={`${import.meta.env.BASE_URL}licences.txt`}
        >
          Full licence texts
        </a>
      </>
    ),
  },
  version: {
    title: 'Version 3.0',
    body: (
      <>
        <p>
          Every tool works in this version. The app around them is new. Inside, tools are being rewritten one group at a
          time so that they can offer cloud projects and heavier processing later.
        </p>
        <List
          items={[
            `New in version 3: ${GATED ? 'accounts, ' : ''}the Converter, export presets, search, themes and settings`,
            'The other tools run on the version 2.0 engine, inside this app',
            ...(GATED ? [] : ['Designs, scenes and assets from version 2.0 in this browser open here as they are']),
          ]}
        />
      </>
    ),
  },
};

export function Answers({ question, onClose }: { question: Question | null; onClose(): void }) {
  if (!question) return null;
  const { title, body } = ANSWERS[question];
  return (
    <Dialog open onOpenChange={onClose} title={title} width="narrow">
      <div className="grid gap-3 leading-relaxed">{body}</div>
    </Dialog>
  );
}
