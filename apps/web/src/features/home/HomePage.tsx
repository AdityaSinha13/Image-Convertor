import { ArrowRight, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, NavigationType, useLocation, useNavigate, useNavigationType } from 'react-router';
import { FileIntake } from '@/app/shell/FileIntake';
import { usesHash } from '@/app/router-mode';
import { appPath, WORKSPACES } from '@/app/tools';
import { LogoMark } from '@/components/Logo';
import { useMedia } from '@/lib/use-media';
import { useIntake } from '@/stores/intake';
import { isDark, toggleTheme, useSettings } from '@/stores/settings';
import { Answers, type Question } from './Answers';
import { calm, useCrystalStage } from './crystal-stage';
import { flyIn, startMotion } from './home-motion';
import { LiveTools } from './LiveTools';
import { AllTools, Final, Uses, Why } from './sections';
import { Shards, SHARDS } from './Shards';
import './home.css';

const TITLE = 'PixelVolt: photo editing, AI, design and 3D in your browser';
const MENU = [
  ['top', 'Home'],
  ['features', 'Features'],
  ['studio-ai', 'AI Studio'],
  ['studio-3d', '3D Studio'],
  ['tools', 'Creative Tools'],
  ['about', 'About'],
];
/** Which menu entry each part of the page belongs to. */
const PART_OF: Record<string, string> = {
  top: 'top',
  features: 'features',
  showcase: 'features',
  about: 'about',
  uses: 'about',
  tools: 'tools',
};

/** Where the page was when the visitor left it for the app. */
let leftAt = 0;

const shardAt = (id: string) => SHARDS.findIndex((s) => s.id === id);

function scrollToPart(id: string, smooth: boolean): void {
  requestAnimationFrame(() => {
    const to = document.getElementById(id);
    to?.focus({ preventScroll: true });
    to?.scrollIntoView({ behavior: smooth && !calm() ? 'smooth' : 'auto' });
  });
}

export function HomePage() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const flying = useRef(false);
  const navigate = useNavigate();
  const { hash } = useLocation();
  const stage = useCrystalStage(root, canvas);
  const [shard, setShard] = useState(() => Math.max(0, shardAt(hash.slice(1))));
  const [part, setPart] = useState({ id: 'top', stuck: false });
  const [menu, setMenu] = useState(false);
  const [question, setQuestion] = useState<Question | null>(null);

  useLayoutEffect(() => {
    document.title = TITLE;
    document.documentElement.classList.add('home');
    return () => document.documentElement.classList.remove('home');
  }, []);
  useLayoutEffect(() => startMotion(root.current!, stage), [stage]);
  useEffect(() => stage.current.wake(), [shard, stage]);

  // Files dropped or pasted on this page open in the app
  useEffect(() => {
    const taker = () => void navigate('/app');
    useIntake.setState({ taker });
    return () => useIntake.setState((s) => (s.taker === taker ? { taker: null } : s));
  }, [navigate]);

  useEffect(() => {
    const page = root.current!;
    const look = () => {
      const all = [...page.querySelectorAll('#hmain > section')];
      const at = all.findLast((s) => s.getBoundingClientRect().top < 100) ?? all[0];
      const next = { id: at.id, stuck: scrollY > 30 };
      setPart((p) => (p.id === next.id && p.stuck === next.stuck ? p : next));
    };
    look();
    addEventListener('scroll', look, { passive: true });
    return () => removeEventListener('scroll', look);
  }, []);

  const arrival = useNavigationType();
  useEffect(() => {
    // The Back button returns to the same place on the page
    if (arrival === NavigationType.Pop && leftAt) scrollTo(0, leftAt);
    let at = 0;
    const note = () => {
      at = scrollY;
    };
    addEventListener('scroll', note, { passive: true });
    return () => {
      removeEventListener('scroll', note);
      leftAt = at;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!usesHash && hash) scrollToPart(hash.slice(1), false);
    // Only for the address the page was opened with. Later jumps are handled as they are clicked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Links such as #features work anywhere on this page. */
  const clicked = (e: MouseEvent) => {
    const a = (e.target as Element).closest?.('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    const id = a.getAttribute('href')!.slice(1);
    setMenu(false);
    if (!usesHash) void navigate({ hash: id === 'top' ? '' : id }, { preventScrollReset: true });
    // A link to a workspace opens its panel first, so the page scrolls to the right place
    if (shardAt(id) >= 0) setShard(shardAt(id));
    scrollToPart(id, true);
  };
  const fly = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button || calm()) return;
    e.preventDefault();
    if (flying.current) return;
    flying.current = true;
    void import('@/app/shell/AppShell');
    flyIn(root.current!, stage.current, () => void navigate('/app'));
  };

  let active = PART_OF[part.id];
  if (part.id === 'features' && shard === 2) active = 'studio-ai';
  if (part.id === 'features' && shard === 3) active = 'studio-3d';
  return (
    <div id="home" ref={root} onClick={clicked}>
      <a
        href="#top"
        className="fixed top-3 left-3 z-80 -translate-y-20 rounded-md bg-foreground px-4 py-3 focus:translate-y-0"
        style={{ color: 'var(--bg)' }}
      >
        Skip to content
      </a>
      <div ref={canvas} />
      <NavBar active={active} part={part} open={menu} onOpen={setMenu} onFly={fly} />
      <main id="hmain">
        <section className="hero night" id="top" tabIndex={-1}>
          <div className="wrap">
            <h1>
              <span className="ln">
                <span>Create beyond</span>
              </span>{' '}
              <span className="ln">
                <em>the ordinary.</em>
              </span>
            </h1>
            <p className="lede">
              From powerful image editing and intelligent AI enhancement to cinematic 3D rendering and professional
              creative production — everything you need to bring your imagination to life.
            </p>
            <div className="ctas">
              <Link className="btn volt big" to="/app" onClick={fly}>
                Launch PixelVolt <ArrowRight className="ic" aria-hidden />
              </Link>
              <a className="btn ghost big" href="#features">
                Explore features
              </a>
            </div>
            <p className="fact">
              <ShieldCheck className="ic" aria-hidden />
              Runs in your browser. Your images stay on your device.
            </p>
          </div>
          <i className="cslot" aria-hidden />
        </section>
        <section className="six night" id="features" tabIndex={-1}>
          <div className="wrap">
            <div className="shead">
              <h2>One crystal, six workspaces</h2>
              <p>
                Each shard opens a full studio. They share one image library, so a picture you add once is ready in all
                of them.
              </p>
            </div>
            <Shards open={shard} onOpen={setShard} />
          </div>
        </section>
        <section className="live" id="showcase" tabIndex={-1}>
          <div className="wrap">
            <div className="shead">
              <h2>Try the real tools here</h2>
              <p>
                These are not recordings. Each one runs PixelVolt’s own engine in this page, on our sample or on a
                picture of yours.
              </p>
            </div>
            <LiveTools />
          </div>
        </section>
        <Why />
        <Uses />
        <AllTools />
        <Final onFly={fly} />
      </main>
      <Footer onAsk={setQuestion} />
      <Answers question={question} onClose={() => setQuestion(null)} />
      <FileIntake />
    </div>
  );
}

const Brand = () => (
  <a className="brand" href="#top" aria-label="PixelVolt home">
    <LogoMark className="vm" />
    <span className="wm">PixelVolt</span>
  </a>
);

interface NavBarProps {
  active: string | undefined;
  part: { id: string; stuck: boolean };
  open: boolean;
  onOpen(open: boolean): void;
  onFly(e: MouseEvent): void;
}

const NIGHT = new Set(['top', 'features', 'uses', 'start']);

function NavBar({ active, part, open, onOpen, onFly }: NavBarProps) {
  const bar = useRef<HTMLElement>(null);
  useMedia('(prefers-color-scheme: dark)'); // redraws when the system theme changes
  const dark = isDark(useSettings((s) => s.theme));
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      onOpen(false);
      bar.current?.querySelector<HTMLElement>('#hburger')?.focus();
    };
    const outside = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) onOpen(false);
    };
    addEventListener('keydown', key);
    addEventListener('pointerdown', outside);
    return () => {
      removeEventListener('keydown', key);
      removeEventListener('pointerdown', outside);
    };
  }, [open, onOpen]);
  const theme = `Switch to ${dark ? 'light' : 'dark'} theme`;
  return (
    <header
      ref={bar}
      className={['hnav', part.stuck && 'stuck', NIGHT.has(part.id) && 'night', open && 'open']
        .filter(Boolean)
        .join(' ')}
    >
      <Brand />
      <nav id="hmenu" aria-label="Main">
        {MENU.map(([id, name], i) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={active === id ? 'true' : undefined}
            style={{ '--n': i } as React.CSSProperties}
          >
            {name}
          </a>
        ))}
        <a className="only-m" href="#features">
          Explore Workspace
        </a>
      </nav>
      <div className="hright">
        <a className="quiet" href="#features">
          Explore Workspace
        </a>
        <button className="btn icon" type="button" aria-label={theme} title={theme} onClick={toggleTheme}>
          {dark ? <Moon className="ic" /> : <Sun className="ic" />}
        </button>
        <Link className="btn volt" to="/app" onClick={onFly}>
          Launch Studio
        </Link>
        <button
          className="btn icon"
          id="hburger"
          type="button"
          aria-label={open ? 'Close menu' : 'Menu'}
          aria-expanded={open}
          aria-controls="hmenu"
          onClick={() => onOpen(!open)}
        >
          <i />
          <i />
        </button>
      </div>
    </header>
  );
}

function Footer({ onAsk }: { onAsk(q: Question): void }) {
  const ask = (q: Question, label: string) => (
    <button type="button" onClick={() => onAsk(q)}>
      {label}
    </button>
  );
  return (
    <footer className="foot night">
      <div className="wrap">
        <div className="fbrand">
          <Brand />
          <p>Create beyond pixels.</p>
        </div>
        <nav aria-label="Workspaces">
          <h2>Workspaces</h2>
          {WORKSPACES.map((w) => (
            <Link key={w.name} to={appPath(w.path)}>
              {w.name}
            </Link>
          ))}
        </nav>
        <nav aria-label="Product">
          <h2>Product</h2>
          <a href="#features">Features</a>
          <a href="#showcase">Live demos</a>
          <a href="#tools">All tools</a>
          <a href="#about">About</a>
          {ask('keys', 'Keyboard shortcuts')}
        </nav>
        <nav aria-label="Details">
          <h2>Details</h2>
          {ask('privacy', 'Privacy')}
          {ask('docs', 'Documentation')}
          {ask('licences', 'Libraries and licences')}
          {ask('version', 'Version 3.0, in progress')}
        </nav>
        <p className="made">Pictures on this page were enlarged, edited or rendered with PixelVolt.</p>
      </div>
    </footer>
  );
}
