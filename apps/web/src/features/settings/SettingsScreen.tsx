import { machine } from '@pixelvolt/image-engine';
import { useState, type ReactNode } from 'react';
import { ColourField, Hint, SegmentField, SelectField, SliderField, SwitchField, TextField } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { KeyList } from '@/app/shell/shortcuts';
import { FORMAT_CHOICES } from '@/features/converter/ConverterOptions';
import { cn } from '@/lib/cn';
import { ACCOUNTS } from '@/lib/edition';
import { flushSession, forgetSession } from '@/lib/session';
import { notify } from '@/stores/notes';
import { ACCENTS, DEFAULTS, setSettings, useSettings, type Accent } from '@/stores/settings';

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card className="grid gap-[18px] p-5">
    <h2>{title}</h2>
    {children}
  </Card>
);

const lanes = [
  ['auto', 'Automatic'],
  ...['1', '2', '3', '4', '6', '8'].map((n) => [n, n] as const),
] as const satisfies readonly (readonly [string, string])[];

export function SettingsScreen() {
  const s = useSettings();
  const [naming, setNaming] = useState(s.naming);
  const [resetting, setResetting] = useState(false);
  const keep = (on: boolean) => {
    setSettings({ keep: on });
    void (on ? flushSession() : forgetSession()).then(() =>
      notify(
        on
          ? 'Open images will be kept for next time'
          : 'Kept images were erased. The ones open now stay until you close the page.',
      ),
    );
  };
  return (
    <div className="grid max-w-[1080px] items-start gap-5 @[820px]/page:grid-cols-2">
      <div className="grid gap-5">
        <Section title="Appearance">
          <SegmentField
            label="Theme"
            value={s.theme}
            options={[
              ['system', 'System'],
              ['light', 'Light'],
              ['dark', 'Dark'],
            ]}
            onChange={(theme) => setSettings({ theme })}
          />
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-medium">Accent colour</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(ACCENTS) as Accent[]).map((k) => (
                <label
                  key={k}
                  className={cn(
                    'relative flex min-h-11 cursor-pointer items-center gap-2 rounded-[9px] border px-2.5 text-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ring',
                    s.accent === k && 'border-primary bg-accent',
                  )}
                >
                  <input
                    type="radio"
                    name="accent"
                    checked={s.accent === k}
                    onChange={() => setSettings({ accent: k })}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                  <i
                    className="size-[18px] shrink-0 rounded-full"
                    style={{ background: `light-dark(${ACCENTS[k].light}, ${ACCENTS[k].dark})` }}
                  />
                  {ACCENTS[k].label}
                </label>
              ))}
            </div>
          </fieldset>
        </Section>
        <Section title="Export defaults">
          <SelectField
            label="Format"
            value={s.format}
            options={FORMAT_CHOICES}
            onChange={(format) => setSettings({ format })}
          />
          <SliderField
            label="Quality for JPG, WebP and AVIF"
            min={10}
            max={100}
            value={s.quality}
            onChange={(quality) => setSettings({ quality })}
          />
          <SelectField
            label="SVG size"
            hint="Longest side when an SVG becomes pixels. Applies to SVGs you add from now on."
            value={String(s.svgSide)}
            options={['1000', '2000', '3000', '4000', '6000'].map((n) => [n, `${n} px`] as const)}
            onChange={(n) => setSettings({ svgSide: Number(n) })}
          />
          <TextField
            label="File names"
            hint="Use {name}, {n}, {w}, {h}, {format} or {date}."
            value={naming}
            onChange={setNaming}
            onDone={() => {
              const next = naming.trim() || '{name}';
              setNaming(next);
              setSettings({ naming: next });
            }}
          />
          <ColourField
            label="Fill colour when transparency is lost"
            value={s.bg}
            onChange={(bg) => setSettings({ bg })}
          />
        </Section>
        <Section title="Behaviour">
          <SwitchField
            label="Convert as soon as images are added"
            hint="Applies to the Converter"
            checked={s.auto}
            onChange={(auto) => setSettings({ auto })}
          />
          <SelectField
            label="Save several files as"
            value={s.saveAs}
            options={[
              ['zip', 'One ZIP file'],
              ['files', 'Separate files'],
            ]}
            hint={s.saveAs === 'files' ? 'Your browser may ask for permission to save many files.' : undefined}
            onChange={(saveAs) => setSettings({ saveAs })}
          />
          <SwitchField
            label="Download when a queue finishes"
            checked={s.autoSave}
            onChange={(autoSave) => setSettings({ autoSave })}
          />
          <SelectField
            label="Images at once"
            value={String(s.lanes)}
            options={lanes}
            hint={`This browser reports ${machine.cores} processor threads. Automatic would use ${s.lanes === 'auto' ? machine.lanes() : 'a number that suits it'}. Fewer keeps the computer cooler.`}
            onChange={(n) => setSettings({ lanes: n === 'auto' ? 'auto' : Number(n) })}
          />
        </Section>
      </div>
      <div className="grid gap-5">
        <Section title="Keyboard">
          <SwitchField
            label="Single-key shortcuts"
            hint="Turn off if they clash with a screen reader or voice control"
            checked={s.keys}
            onChange={(keys) => setSettings({ keys })}
          />
          <KeyList />
        </Section>
        <Section title="Privacy">
          <p className="text-sm">
            {ACCOUNTS
              ? 'Images are opened, edited and converted on this device. The tools have no upload step, and your images and their names are never sent anywhere. Your account keeps your name, email address, settings and presets.'
              : 'Everything happens on this device. The app has no upload step, no account and no analytics, and it never sends your images or their names anywhere.'}
          </p>
          <SwitchField
            label="Keep open images for next time"
            hint="They are saved in this browser only. Turning this off erases the saved copies."
            checked={s.keep}
            onChange={keep}
          />
          <Button className="justify-self-start" onClick={() => setResetting(true)}>
            Reset all settings
          </Button>
        </Section>
        <Hint>
          Built with React, Radix, Tailwind CSS, Zustand, Dexie, GSAP, libavif, libaom, libwebp, libheif (LGPL), UTIF,
          UPNG, gifenc and pako. Icons: Lucide. Fonts: Archivo and Geist.
        </Hint>
      </div>
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        title="Reset all settings?"
        text="Theme, defaults and presets go back to how they were. Your open images stay."
        yes="Reset"
        onConfirm={() => {
          setSettings(structuredClone(DEFAULTS));
          setNaming(DEFAULTS.naming);
        }}
      />
    </div>
  );
}
