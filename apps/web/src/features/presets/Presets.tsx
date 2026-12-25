import { fileSize, FORMATS } from '@pixelvolt/image-engine';
import { Pencil, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Hint } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { IconButton } from '@/components/ui/tooltip';
import { notify } from '@/stores/notes';
import { PRESETS, setSettings, useSettings, type Preset } from '@/stores/settings';
import { PresetDialog } from './PresetDialog';

const BLANK: Preset = {
  id: '',
  name: '',
  format: 'jpg',
  quality: 85,
  mode: 'max',
  w: 1920,
  h: 0,
  fit: 'inside',
  bg: '#ffffff',
  enlarge: false,
  maxKB: 0,
  note: '',
};

function describe(p: Preset): string {
  const info = FORMATS[p.format];
  const parts = [info.label];
  if (info.lossy) parts.push(`quality ${p.quality}`);
  parts.push(
    p.mode === 'none' ? 'original size' : p.mode === 'max' ? `up to ${p.w} px` : `${p.w || 'auto'} × ${p.h || 'auto'}`,
  );
  if (p.maxKB) parts.push(`under ${fileSize(p.maxKB * 1024)}`);
  return parts.join(', ');
}

export function Presets() {
  const presets = useSettings((s) => s.presets);
  const [editing, setEditing] = useState<Preset | null>(null);
  const [resetting, setResetting] = useState(false);
  const remove = (p: Preset) => {
    const before = presets;
    setSettings({ presets: presets.filter((x) => x.id !== p.id) });
    notify('Preset deleted', { action: { label: 'Undo', run: () => setSettings({ presets: before }) } });
  };
  return (
    <Card className="grid gap-4 p-5">
      <Hint>
        Starting points for the Converter that you can change. Platform rules change often, so check them before a big
        upload.
      </Hint>
      <ul>
        {presets.map((p) => (
          <li key={p.id} className="flex min-h-[60px] items-center border-t py-1.5">
            <div className="flex-1">
              <b className="block font-medium">{p.name}</b>
              <span className="text-[13px] text-muted-foreground">{describe(p)}</span>
            </div>
            <IconButton label={`Edit ${p.name}`} onClick={() => setEditing(p)}>
              <Pencil />
            </IconButton>
            <IconButton label={`Delete ${p.name}`} onClick={() => remove(p)}>
              <X />
            </IconButton>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setEditing(BLANK)}>
          <Plus /> New preset
        </Button>
        <Button onClick={() => setResetting(true)}>Restore defaults</Button>
      </div>
      {editing && <PresetDialog key={editing.id} preset={editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        title="Restore default presets?"
        text="Your own presets and changes will be replaced."
        yes="Restore"
        onConfirm={() => setSettings({ presets: [...PRESETS] })}
      />
    </Card>
  );
}
