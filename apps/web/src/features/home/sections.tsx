import { ArrowRight, Cpu, Download, Image as ImageIcon, Search } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router';
import { appPath, STUDIO_TOOLS, WORKSPACES } from '@/app/tools';
import { V2_URL } from '@/app/version-two';
import { GATED } from '@/lib/edition';
import { useMedia } from '@/lib/use-media';
import { art } from './art';
import { WIDE_MOUSE } from './home-motion';

const lazy = { loading: 'lazy', decoding: 'async' } as const;

/** Counts up when it comes into view. The real number is in the page from the start. */
const Count = ({ n }: { n: number }) => <b data-count={n}>{n}</b>;

export const Why = () => (
  <section className="why" id="about" tabIndex={-1}>
    <div className="wrap">
      <div className="shead">
        <h2>Built to stay with you</h2>
        <p>
          {GATED
            ? 'PixelVolt does its work in your browser. Your account keeps your settings. Your pictures stay with you.'
            : 'PixelVolt runs in your browser. There is no account and no server doing the work.'}
        </p>
      </div>
      <div className="facts">
        <article className="f-local">
          <h3>Your images never leave</h3>
          <p>Opening, editing, AI and export all happen on this device. The app has no upload step.</p>
          <div className="route" aria-hidden>
            <span>
              <ImageIcon className="ic" />
              Your picture
            </span>
            <i />
            <span>
              <Cpu className="ic" />
              Your device
            </span>
            <i />
            <span>
              <Download className="ic" />
              Your file
            </span>
          </div>
        </article>
        <article className="f-ai">
          <h3>Real models, named</h3>
          <ul>
            <li>
              <b>U²-Netp</b> and <b>Silueta</b> cut out subjects
            </li>
            <li>
              <b>MobileSAM</b> selects what you click
            </li>
            <li>
              <b>Real-ESRGAN</b> enlarges and cleans
            </li>
          </ul>
        </article>
        <article className="f-num">
          <Count n={STUDIO_TOOLS.length} />
          <p>tools across six workspaces</p>
        </article>
        <article className="f-3d">
          <img
            src={art('f-3d')}
            alt="Glass, chrome and glowing shapes rendered in the 3D Studio"
            width={1100}
            height={620}
            {...lazy}
          />
          <div>
            <h3>3D you can turn, light and render</h3>
            <p>
              <Count n={15} /> shapes, <Count n={16} /> materials, real shadows, water, particles and bloom, drawn live
              by your graphics card.
            </p>
          </div>
        </article>
        <article className="f-num">
          <Count n={12} />
          <p>kinds of workflow step, run on one image or a folder</p>
        </article>
        <article className="f-out">
          <h3>Files the rest of your work can open</h3>
          <p className="exts">
            {['PNG', 'JPG', 'WebP', 'AVIF', 'TIFF', 'GIF', 'BMP', 'GLB', 'GLTF', 'WebM'].map((x) => (
              <span key={x}>{x}</span>
            ))}
          </p>
        </article>
      </div>
    </div>
  </section>
);

const USES = [
  ['u-shop', 'creative/ecommerce', 'Ecommerce photography', 'One clean background for the whole catalogue'],
  ['u-social', 'creative/templates', 'Social posts', 'Sized for feeds and stories'],
  ['u-brand', 'creative/colour-lab', 'Brand palettes', 'Harmonies, gradients and contrast checks'],
  ['u-launch', '3d/mockups', 'Product launches', 'A lit stage for a flat packshot'],
  ['u-art', 'creative/design', 'Digital artwork', 'Layers, blending and clean cut-outs'],
  ['u-bottle', '3d/mockups', '3D mockups', 'Your label on a bottle, jar or box'],
  ['u-banner', 'creative/design', 'Marketing banners', 'Headline, offer and product in minutes'],
  ['u-web', 'image-studio/convert', 'Website assets', 'Small files and exact sizes'],
  ['u-neon', '3d', 'Visual experiments', 'Neon, oceans and ten kinds of particles'],
];

export function Uses() {
  const wide = useMedia(WIDE_MOUSE);
  const still = useMedia('(prefers-reduced-motion: reduce)');
  // Without the sideways journey, the cards can be swiped
  const swipe = !wide || still;
  return (
    <section className={`uses night${swipe ? ' swipe' : ''}`} id="uses" tabIndex={-1}>
      <div className="upin">
        <div className="wrap">
          <h2>What people can make with it</h2>
        </div>
        <ul className="reel" tabIndex={swipe ? 0 : undefined} aria-label="What people can make">
          {USES.map(([file, path, name, text]) => (
            <li key={file}>
              <Link to={appPath(path)}>
                <img src={art(file)} alt="" width={720} height={900} {...lazy} />
                <span>
                  <b>{name}</b>
                  {text}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const here = STUDIO_TOOLS.filter((t) => !t.milestone).length;

export function AllTools() {
  const [text, setText] = useState('');
  const t = useDeferredValue(text.trim().toLowerCase());
  const groups = WORKSPACES.map((w) => ({
    ...w,
    tools: w.tools.filter((x) => `${w.name} ${x.name} ${x.about}`.toLowerCase().includes(t)),
  })).filter((w) => w.tools.length);
  return (
    <section className="all" id="tools" tabIndex={-1}>
      <div className="wrap">
        <div className="shead">
          <div>
            <h2>All {STUDIO_TOOLS.length} tools</h2>
            {here < STUDIO_TOOLS.length && (
              <p style={{ marginTop: 14 }}>
                Version 3 is being built. {here} of them are here so far, and the rest are marked. All of them work in{' '}
                {V2_URL ? (
                  <a href={V2_URL} style={{ textDecoration: 'underline', textUnderlineOffset: 4 }}>
                    version 2.0
                  </a>
                ) : (
                  'version 2.0'
                )}
                .
              </p>
            )}
          </div>
          <label className="search">
            <Search className="ic" aria-hidden />
            <input
              type="search"
              placeholder="Filter, for example crop or neon"
              aria-label="Filter the tools"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        </div>
        <div className="tgrid">
          {groups.map((w) => (
            <section key={w.name}>
              <h3>{w.name}</h3>
              <ul>
                {w.tools.map((x) => (
                  <li key={x.id}>
                    <Link to={appPath(x.path)}>
                      <x.icon className="ic" aria-hidden />
                      <b>{x.name}</b>
                      <span>
                        {x.about}
                        {x.milestone && <em className="later">Not in version 3 yet</em>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {!groups.length && <p className="py-12 text-center text-muted-foreground">No tool matches that word.</p>}
      </div>
    </section>
  );
}

export const Final = ({ to, onFly }: { to: string; onFly: React.MouseEventHandler }) => (
  <section className="final night" id="start" tabIndex={-1}>
    <div className="wrap">
      <h2>
        <span>Your creative workflow.</span> <em>Reimagined.</em>
      </h2>
      <p>Everything you need to create, transform and bring ideas to life.</p>
      <Link className="btn volt big" to={to} onClick={onFly}>
        Enter PixelVolt <ArrowRight className="ic" aria-hidden />
      </Link>
    </div>
    <i className="cslot" aria-hidden />
  </section>
);
