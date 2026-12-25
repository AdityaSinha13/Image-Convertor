import {
  copyCanvas,
  decodeFile,
  encode,
  explain,
  fileSize,
  FILTERS,
  freshEdits,
  loadSource,
  renderEdits,
  scaleTo,
  sniff,
  type FilterKey,
  type Pic,
} from '@pixelvolt/image-engine';
import { Crop, Download, Image as ImageIcon, LoaderCircle, Shrink } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { CompareView } from '@/components/CompareView';
import { SegmentField, SelectField, SliderField } from '@/components/fields';
import { Button } from '@/components/ui/button';
import { saveFile } from '@/lib/save';
import { change } from '@/lib/text';
import { pickFiles } from '@/stores/intake';
import { getItem, whenRead } from '@/stores/library';
import { notify } from '@/stores/notes';
import { queues } from '@/stores/queues';
import { art } from './art';

/** A picture for the demos: one of ours, or one the visitor added. */
interface Subject {
  pic: Pic;
  /** Without an extension. */
  name: string;
  /** Size of the visitor's own file. */
  size?: number;
  /** Size of our sample as a PNG, once it is known. */
  asPng?: number;
  /** Its place in the library. */
  id?: string;
}

const LONGEST = 1400;

async function sample(name: 'room' | 'headphones'): Promise<Subject> {
  const blob = await (await fetch(art(name))).blob();
  return { pic: (await decodeFile(blob, 'WebP')).pic, name: name === 'room' ? 'armchair' : name };
}

async function fromLibrary(id: string): Promise<Subject> {
  await whenRead(id);
  const item = getItem(id);
  if (item?.state !== 'ready') throw new Error(item?.err);
  const pic = await loadSource(item);
  const k = Math.min(1, LONGEST / Math.max(pic.width, pic.height));
  return { pic: scaleTo(pic, pic.width * k, pic.height * k, true), name: item.name, size: item.file.size, id };
}

interface Drawn {
  before: Pic;
  after: Pic;
  /** What it was drawn from. */
  of: Subject;
}

const DEMOS = [
  { id: 'edit', name: 'Photo editing', icon: Crop, Demo: EditDemo },
  { id: 'squeeze', name: 'Compression', icon: Shrink, Demo: SqueezeDemo },
] as const;

/* The other six demonstrations of 2.0 use the AI and 3D engines. They come back together with those tools. */

interface LiveToolsProps {
  /** Runs what a visitor asked for, or asks them for an account first. */
  members(go: () => void): void;
}

export function LiveTools({ members }: LiveToolsProps) {
  const [at, setAt] = useState(0);
  const [own, setOwn] = useState<Subject | null>(null);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Nothing is opened until the section is close
  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: '160px' });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);

  const keys = (e: KeyboardEvent) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = (at + by + DEMOS.length) % DEMOS.length;
    setAt(next);
    tabs.current[next]?.focus();
  };
  const choose = () =>
    members(() =>
      pickFiles('file', ([id]) => {
        fromLibrary(id).then(setOwn, (e: unknown) => notify(getItem(id)?.err || explain(e), { bad: true }));
      }),
    );
  const { Demo, id } = DEMOS[at];
  return (
    <div className="bench" ref={box}>
      <div className="btabs" role="tablist" aria-label="Demonstrations" onKeyDown={keys}>
        {DEMOS.map((d, i) => (
          <button
            key={d.id}
            ref={(e) => void (tabs.current[i] = e)}
            type="button"
            role="tab"
            id={`bt-${d.id}`}
            aria-controls="bench"
            aria-selected={i === at}
            tabIndex={i === at ? 0 : -1}
            onClick={() => setAt(i)}
          >
            <d.icon className="ic" aria-hidden />
            {d.name}
          </button>
        ))}
      </div>
      <div className="bstage" id="bench" role="tabpanel" aria-labelledby={`bt-${id}`}>
        {seen ? <Demo key={id} own={own} onChoose={choose} members={members} /> : <Stage drawn={null}>{null}</Stage>}
      </div>
    </div>
  );
}

interface DemoProps extends LiveToolsProps {
  own: Subject | null;
  onChoose(): void;
}

function Stage({
  drawn,
  error,
  labels = ['Before', 'After'],
  children,
}: {
  drawn: Drawn | null;
  error?: string;
  labels?: [string, string];
  children: ReactNode;
}) {
  return (
    <>
      <div className="bview">
        {drawn ? (
          <CompareView before={drawn.before} after={drawn.after} beforeLabel={labels[0]} afterLabel={labels[1]} />
        ) : (
          <p className="flex items-center gap-2.5 text-muted-foreground">
            {error || (
              <>
                <LoaderCircle className="size-5 animate-spin" /> Starting
              </>
            )}
          </p>
        )}
      </div>
      <div className="bctl">{children}</div>
    </>
  );
}

const Mine = ({ own, onChoose }: Pick<DemoProps, 'own' | 'onChoose'>) => (
  <Button onClick={onChoose}>
    <ImageIcon /> {own ? 'Change picture' : 'Use my picture'}
  </Button>
);

/** The visitor's picture, or our sample, which is opened the first time it is needed. */
function useSubject(own: Subject | null, name: 'room' | 'headphones') {
  const [ours, setOurs] = useState<Subject | null>(null);
  const [error, setError] = useState('');
  const needed = !own && !ours;
  useEffect(() => {
    if (!needed) return;
    let live = true;
    sample(name).then(
      (s) => live && setOurs(s),
      () => live && setError('The sample picture did not load. Check your connection, then reload.'),
    );
    return () => {
      live = false;
    };
  }, [needed, name]);
  return { subject: own ?? ours, error };
}

/** The original only has to be copied when the picture changes. */
const beforeOf = (subject: Subject, last: Drawn | null): Pic =>
  last?.of === subject ? last.before : copyCanvas(subject.pic);

const FILTER_CHOICES = (Object.keys(FILTERS) as FilterKey[]).map((k) => [k, FILTERS[k].label] as const);

function EditDemo({ own, onChoose, members }: DemoProps) {
  const { subject, error } = useSubject(own, 'room');
  const [tone, setTone] = useState({ exposure: 8, contrast: 10, warmth: 22 });
  const [filter, setFilter] = useState<FilterKey>('none');
  const [drawn, setDrawn] = useState<Drawn | null>(null);

  useEffect(() => {
    if (!subject) return;
    // At most one drawing for each frame, however fast a slider moves
    const frame = requestAnimationFrame(() => {
      const e = freshEdits();
      const after = renderEdits(subject.pic, { ...e, adj: { ...e.adj, ...tone }, filter }, { maxSide: 1100 });
      setDrawn((d) => ({ before: beforeOf(subject, d), after, of: subject }));
    });
    return () => cancelAnimationFrame(frame);
  }, [subject, tone, filter]);

  const save = async () => {
    const e = freshEdits();
    const full = renderEdits(subject!.pic, { ...e, adj: { ...e.adj, ...tone }, filter });
    await saveFile(`${subject!.name}-edited.jpg`, await encode(full, 'jpg', 90));
  };
  const slider = (key: keyof typeof tone, label: string) => (
    <div className="field">
      <SliderField
        label={label}
        min={-100}
        max={100}
        value={tone[key]}
        onChange={(v) => setTone((t) => ({ ...t, [key]: v }))}
      />
    </div>
  );
  return (
    <Stage drawn={drawn} error={error}>
      {slider('exposure', 'Exposure')}
      {slider('contrast', 'Contrast')}
      {slider('warmth', 'Warmth')}
      <div className="field">
        <SelectField label="Filter" value={filter} options={FILTER_CHOICES} onChange={setFilter} />
      </div>
      <div className="end">
        <Mine own={own} onChoose={onChoose} />
        <Button variant="default" disabled={!drawn} onClick={() => members(() => void save())}>
          <Download /> Save it
        </Button>
      </div>
    </Stage>
  );
}

type Squeezed = 'webp' | 'jpg' | 'avif';

function SqueezeDemo({ own, onChoose, members }: DemoProps) {
  const { subject, error } = useSubject(own, 'headphones');
  const navigate = useNavigate();
  const [format, setFormat] = useState<Squeezed>('webp');
  const [quality, setQuality] = useState(60);
  const [result, setResult] = useState<(Drawn & { blob: Blob; format: Squeezed; base: number }) | null>(null);

  useEffect(() => {
    if (!subject) return;
    let live = true;
    const wait = setTimeout(async () => {
      try {
        const base = subject.size ?? (subject.asPng ??= (await encode(subject.pic, 'png')).size);
        const blob = await encode(subject.pic, format, quality);
        const after = (await decodeFile(blob, await sniff(blob))).pic;
        if (live) setResult((r) => ({ before: beforeOf(subject, r), after, of: subject, blob, format, base }));
      } catch (e) {
        if (live) notify(explain(e), { bad: true });
      }
    }, 70);
    return () => {
      live = false;
      clearTimeout(wait);
    };
  }, [subject, format, quality]);

  return (
    <Stage drawn={result} error={error} labels={['Original', 'Compressed']}>
      <div className="field seged">
        <SegmentField
          label="Format"
          value={format}
          options={[
            ['webp', 'WebP'],
            ['jpg', 'JPG'],
            ['avif', 'AVIF'],
          ]}
          onChange={setFormat}
        />
      </div>
      <div className="field">
        <SliderField label="Quality" min={5} max={100} value={quality} onChange={setQuality} />
      </div>
      {result && (
        <div className="stats">
          <b>{fileSize(result.blob.size)}</b>
          {subject?.size ? 'Your file' : 'As PNG'}: {fileSize(result.base)}, {change(result.base, result.blob.size)}
        </div>
      )}
      <div className="end">
        <Mine own={own} onChoose={onChoose} />
        <Button
          disabled={!result}
          onClick={() => members(() => void saveFile(`${subject!.name}.${result!.format}`, result!.blob))}
        >
          <Download /> Save it
        </Button>
        <Button
          variant="default"
          onClick={() =>
            members(() => {
              queues.convert.setOptions({ format, quality });
              if (own?.id) queues.convert.add([own.id]);
              void navigate('/app/image-studio/convert');
            })
          }
        >
          Convert many
        </Button>
      </div>
    </Stage>
  );
}
