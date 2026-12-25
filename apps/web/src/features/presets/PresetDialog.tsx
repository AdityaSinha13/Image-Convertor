import { FORMAT_KEYS, FORMATS, newId, type Fit } from '@pixelvolt/image-engine';
import { useState } from 'react';
import { ColourField, NumberField, SelectField, SliderField, SwitchField, TextField } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { notify } from '@/stores/notes';
import { setSettings, useSettings, type Preset } from '@/stores/settings';

const FITS: readonly (readonly [Fit, string])[] = [
  ['inside', 'Keep proportions, fit inside'],
  ['pad', 'Exact size, add space'],
  ['cover', 'Exact size, crop'],
  ['stretch', 'Exact size, stretch'],
];

interface PresetDialogProps {
  /** An empty id makes a new preset. */
  preset: Preset;
  onClose(): void;
  onSave?(preset: Preset): void;
}

export function PresetDialog({ preset, onClose, onSave }: PresetDialogProps) {
  const [p, setP] = useState(preset);
  const [missing, setMissing] = useState(false);
  const set = (changes: Partial<Preset>) => setP({ ...p, ...changes });
  const info = FORMATS[p.format];

  const save = () => {
    const name = p.name.trim();
    if (!name) return setMissing(true);
    const saved = { ...p, name, id: p.id || newId() };
    const { presets } = useSettings.getState();
    setSettings({ presets: p.id ? presets.map((x) => (x.id === p.id ? saved : x)) : [...presets, saved] });
    notify('Preset saved');
    onSave?.(saved);
    onClose();
  };
  return (
    <Dialog
      open
      onOpenChange={onClose}
      title={p.id ? 'Edit preset' : 'New preset'}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="default" onClick={save}>
            Save preset
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <TextField
          label="Name"
          maxLength={60}
          value={p.name}
          hint={
            missing && !p.name.trim() ? (
              <span role="alert" className="text-destructive">
                Give the preset a name first.
              </span>
            ) : undefined
          }
          onChange={(name) => set({ name })}
        />
        <SelectField
          label="Format"
          value={p.format}
          options={FORMAT_KEYS.map((k) => [k, FORMATS[k].label] as const)}
          onChange={(format) => set({ format, ...(!FORMATS[format].alpha && !p.bg && { bg: '#ffffff' }) })}
        />
        {info.lossy && p.format !== 'gif' && (
          <SliderField label="Quality" min={10} max={100} value={p.quality} onChange={(quality) => set({ quality })} />
        )}
        <SelectField
          label="Dimensions"
          value={p.mode}
          options={[
            ['none', 'Keep original size'],
            ['max', 'Limit the longest side'],
            ['box', 'Width and height'],
          ]}
          onChange={(mode) => set({ mode, ...(mode !== 'none' && !p.w && { w: 1920 }) })}
        />
        {p.mode === 'max' && <NumberField label="Longest side (px)" value={p.w} onChange={(w) => set({ w })} />}
        {p.mode === 'box' && (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <NumberField label="Width (px)" value={p.w} min={0} onChange={(w) => set({ w })} />
              <NumberField label="Height (px)" value={p.h} min={0} onChange={(h) => set({ h })} />
            </div>
            <SelectField label="Fit" value={p.fit} options={FITS} onChange={(fit) => set({ fit })} />
          </>
        )}
        {p.mode !== 'none' && (
          <SwitchField label="Allow enlarging" checked={p.enlarge} onChange={(enlarge) => set({ enlarge })} />
        )}
        {info.alpha && (
          <SwitchField
            label="Fill see-through areas"
            checked={!!p.bg}
            onChange={(on) => set({ bg: on ? '#ffffff' : '' })}
          />
        )}
        {p.bg && <ColourField label="Fill colour" value={p.bg} onChange={(bg) => set({ bg })} />}
        <NumberField
          label="Maximum file size (KB)"
          value={p.maxKB}
          min={0}
          max={100000}
          placeholder="No limit"
          onChange={(maxKB) => set({ maxKB })}
        />
        <TextField label="Note" maxLength={140} value={p.note} onChange={(note) => set({ note })} />
      </div>
    </Dialog>
  );
}
