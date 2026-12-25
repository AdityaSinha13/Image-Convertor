import { FORMAT_KEYS, FORMATS, type Fit, type SizeMode } from '@pixelvolt/image-engine';
import { useState } from 'react';
import {
  ColourField,
  Hint,
  NumberField,
  SegmentField,
  SelectField,
  SliderField,
  SwitchField,
  TextField,
} from '@/components/fields';
import { Button } from '@/components/ui/button';
import { PresetDialog } from '@/features/presets/PresetDialog';
import { presetOptions, useQueue, type ImageQueue, type QueueOptions } from '@/stores/queue';
import { useSettings, type Preset } from '@/stores/settings';

export const FORMAT_CHOICES = FORMAT_KEYS.map((k) => [k, FORMATS[k].label] as const);
export const qualityWords = (v: number): string =>
  `${v}${v >= 90 ? ', very high' : v >= 75 ? ', good' : v >= 55 ? ', visible loss up close' : ', strong loss'}`;

const MODES: readonly (readonly [SizeMode, string])[] = [
  ['none', 'Keep original size'],
  ['max', 'Limit the longest side'],
  ['box', 'Fit a width and height'],
  ['percent', 'Percentage'],
];
const FITS: readonly (readonly [Fit, string])[] = [
  ['pad', 'Adding space around it'],
  ['cover', 'Cropping the edges'],
  ['stretch', 'Stretching (distorts)'],
];
const DPI = [
  ['0', 'Leave unset'],
  ...['72', '96', '150', '300', '600'].map((d) => [d, `${d} dpi`] as const),
] as const satisfies readonly (readonly [string, string])[];

/** The options as a preset that has no name yet. */
const asPreset = (o: QueueOptions): Preset => {
  const format = o.format === 'same' ? 'png' : o.format;
  return {
    id: '',
    name: '',
    format,
    quality: o.quality,
    mode: o.mode === 'percent' ? 'none' : o.mode,
    w: o.w,
    h: o.h,
    fit: o.fit,
    bg: FORMATS[format].alpha && !o.fill ? '' : o.bg,
    enlarge: o.enlarge,
    maxKB: o.maxKB,
    note: '',
  };
};

export function ConverterOptions({ queue }: { queue: ImageQueue }) {
  const o = useQueue(queue, (s) => s.options);
  const presets = useSettings((s) => s.presets);
  const [more, setMore] = useState(o.mode !== 'none' || o.maxKB > 0);
  const [draft, setDraft] = useState<Preset | null>(null);
  const set = (changes: Partial<QueueOptions>) => queue.setOptions(changes);
  const format = o.format === 'same' ? 'png' : o.format;
  const info = FORMATS[format];
  const chosen = presets.find((p) => p.id === o.preset);

  return (
    <>
      <SelectField
        label="Preset"
        value={chosen ? o.preset : ''}
        options={[['', 'Custom'], ...presets.map((p) => [p.id, p.name] as const)]}
        hint={chosen?.note}
        onChange={(id) => {
          const p = presets.find((x) => x.id === id);
          set(p ? presetOptions(p) : {});
          if (p && (p.mode !== 'none' || p.maxKB)) setMore(true);
        }}
      />
      <SegmentField
        label="Convert to"
        look="grid"
        value={format}
        options={FORMAT_CHOICES}
        hint={info.about}
        onChange={(f) => set({ format: f, fill: false })}
      />
      {info.lossy && format !== 'gif' && (
        <SliderField
          label="Quality"
          min={10}
          max={100}
          value={o.quality}
          format={qualityWords}
          onChange={(quality) => set({ quality })}
        />
      )}
      {info.alpha && (
        <SwitchField
          label="Fill see-through areas"
          hint="Off keeps transparency"
          checked={o.fill}
          onChange={(fill) => set({ fill })}
        />
      )}
      {(!info.alpha || o.fill) && <ColourField label="Fill colour" value={o.bg} onChange={(bg) => set({ bg })} />}

      <details open={more} onToggle={(e) => setMore(e.currentTarget.open)} className="group border-y">
        <summary className="flex min-h-12 list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
          Size and names
          <i className="mr-1 size-2 -translate-y-0.5 rotate-45 border-r-[1.5px] border-b-[1.5px] border-muted-foreground group-open:translate-y-0.5 group-open:rotate-225" />
        </summary>
        <div className="grid gap-4 pt-1 pb-[18px]">
          <SelectField
            label="Dimensions"
            value={o.mode}
            options={MODES}
            onChange={(mode) =>
              set({
                mode,
                ...(mode === 'max' && !o.w && { w: 1920 }),
                ...(mode === 'box' && !(o.w && o.h) && { w: 1080, h: 1080 }),
              })
            }
          />
          <SizeFields o={o} set={set} />
          <NumberField
            label="Maximum file size (KB)"
            value={o.maxKB}
            min={0}
            max={100000}
            placeholder="No limit"
            onChange={(maxKB) => set({ maxKB })}
          />
          {o.maxKB > 0 && (
            <SwitchField
              label="Reduce dimensions if needed"
              hint="Used only when lower quality is not enough"
              checked={o.shrink}
              onChange={(shrink) => set({ shrink })}
            />
          )}
          {(format === 'jpg' || format === 'png') && (
            <SelectField
              label="Print resolution"
              hint="Changes the printed size, not the pixels."
              value={String(o.dpi ?? 0)}
              options={DPI}
              onChange={(d) => set({ dpi: Number(d), preset: o.preset })}
            />
          )}
          <TextField
            label="File names"
            hint="Use {name}, {n}, {w}, {h}, {format} or {date}. You can also rename any file in the list."
            value={o.naming}
            onChange={(naming) => set({ naming, preset: o.preset })}
          />
        </div>
      </details>
      <Button variant="link" className="justify-start" onClick={() => setDraft(asPreset(o))}>
        Save these options as a preset
      </Button>
      <Hint>
        HEIC and SVG can be opened but not made: browsers have no HEIC writer, and turning a photo into SVG would only
        wrap it.
      </Hint>
      {draft && <PresetDialog preset={draft} onClose={() => setDraft(null)} onSave={(p) => set(presetOptions(p))} />}
    </>
  );
}

function SizeFields({ o, set }: { o: QueueOptions; set(changes: Partial<QueueOptions>): void }) {
  if (o.mode === 'percent')
    return (
      <SliderField
        label="Percentage"
        min={5}
        max={200}
        value={o.pct ?? 50}
        format={(v) => `${v}%`}
        onChange={(pct) => set({ pct })}
      />
    );
  if (o.mode === 'max') return <NumberField label="Longest side (px)" value={o.w} onChange={(w) => set({ w })} />;
  if (o.mode !== 'box') return null;
  const locked = o.fit === 'inside';
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <NumberField label="Width (px)" value={o.w} min={0} placeholder="Auto" onChange={(w) => set({ w })} />
        <NumberField label="Height (px)" value={o.h} min={0} placeholder="Auto" onChange={(h) => set({ h })} />
      </div>
      <SwitchField
        label="Keep proportions"
        hint={
          locked ? 'Fits inside this size. Leave one side empty to work it out.' : 'Every image gets exactly this size'
        }
        checked={locked}
        onChange={(v) => set({ fit: v ? 'inside' : 'pad' })}
      />
      {!locked && (
        <SelectField
          label="Fill the size by"
          value={o.fit}
          options={FITS}
          hint={o.fit !== 'stretch' && (!o.w || !o.h) ? 'Enter both sides to use this.' : undefined}
          onChange={(fit) => set({ fit })}
        />
      )}
    </>
  );
}
