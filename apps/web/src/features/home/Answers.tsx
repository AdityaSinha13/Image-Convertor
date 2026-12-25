import type { ReactNode } from 'react';
import { KeyList } from '@/app/shell/shortcuts';
import { Dialog } from '@/components/ui/dialog';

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
          PixelVolt works on your device. It has no upload step, no account and no analytics, and it never sends your
          images or their names anywhere.
        </p>
        <p>The fonts and converters are part of the app, so it asks nothing of other companies while you use it.</p>
        <p>
          Settings are saved in this browser, and so are the images you have open, so they are still there next time.
          You can turn that off, and erase them, under Settings. Clearing browser data removes everything.
        </p>
        <p>If this copy is on a website, its host can see ordinary page visits, but not your images.</p>
      </>
    ),
  },
  docs: {
    title: 'Documentation',
    body: (
      <>
        <h3 className="font-semibold">Start</h3>
        <p>Open the app, then drop in images, paste them, or choose a folder.</p>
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
            'React, React Router, Radix, Tailwind CSS, Zustand, TanStack Query, cmdk, Sonner, utif2, pako, upng-js, gifenc: MIT',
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
    title: 'Version 3.0, in progress',
    body: (
      <>
        <p>
          PixelVolt is being rebuilt so that it can offer accounts, cloud projects and heavier processing. Tools move
          over one group at a time.
        </p>
        <List
          items={[
            'Here now: the Converter, export presets, search, themes and settings',
            'Files come out the same as in version 2.0',
            'Every tool that has not moved yet is marked, and still works in version 2.0',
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
