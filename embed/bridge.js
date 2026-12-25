'use strict';
/* Runs inside the frame that holds a tool of version 2.0. It connects that tool to the version 3 app around it, without
   changing a file of 2.0: addresses, images, edits, settings, search and messages go through here.
   The other side is src/features/studio/tool-frame.ts, which puts `pvHost` on this window before it adds this file.
   This has to be a plain script. That is what lets it see the names 2.0 declares. */
(async () => {
  const host = window.pvHost;
  const root = document.documentElement;

  try {
    await loadPart('app');
    await Startup.ready;
  } catch {
    host.failed();
    return;
  }

  /* ---------- Addresses: version 3 owns them, so Back and Forward work as anywhere else ---------- */
  let at = '';
  const open = (path) => {
    const hash = '#/app' + (path ? '/' + path : '');
    history.replaceState(null, '', hash);
    root.classList.add('app');
    at = path;
    route(idOf(hash));
  };
  window.visit = async (hash) => {
    const id = idOf(hash);
    if (!id) return host.home();
    const path = PATHS[id];
    if (host.holds(path)) {
      open(path);
      host.moved(path);
      return;
    }
    // The converter, the settings and a few more are screens of version 3
    await null;
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    if (id === 'convert') handOver();
    host.moved(path);
  };

  /** "Send to the converter": its list goes to the converter of version 3. */
  function handOver() {
    const q = queues.convert;
    if (!q.jobs.length) return;
    const items = q.jobs.map((j) => j.item);
    const go = q.state !== 'idle';
    if (go) q.cancel();
    q.jobs = [];
    emit('queue', 'convert');
    share();
    for (const it of items) tell(it);
    host.convert(items.map((it) => idFor.get(it)).filter(Boolean), { ...q.opts }, go);
  }

  /* ---------- Images: one library for the whole app ---------- */
  const PAIRS = 'pixelvolt-pairs';
  const idFor = new Map(); // image here -> its id in version 3
  const itemFor = new Map();
  const arriving = new WeakMap(); // file -> what version 3 said about it
  const sent = new Map(); // image here -> the edits and name version 3 has
  /* 2.0 takes a removed image off the disk only when Undo has run out. Until then these stop it from coming back. */
  const buried = new Set();
  let linked = false;

  const stamp = (it) => `${it.rev || 0}|${it.name}`;
  function pair(it, id) {
    idFor.set(it, id);
    itemFor.set(id, it);
    sent.set(it, stamp(it));
    buried.delete(it.key);
  }
  function write() {
    const rows = [...idFor].map(([it, id]) => [it.key, id]).filter(([key]) => key);
    try {
      localStorage.setItem(PAIRS, JSON.stringify([...rows, ...[...buried].map((key) => [key, null])]));
    } catch {
      /* then images are matched by name and size next time */
    }
  }
  const remember = debounce(write, 600);

  const local = ({ file }) => new File([file], file.name, { type: file.type, lastModified: file.lastModified });
  function dress(it, { name, edits, rev }) {
    if (name) it.name = name;
    if (edits && !it.edits) {
      it.edits = structuredClone(edits);
      it.rev = rev;
    }
  }
  const take = (list) =>
    list.map((x) => {
      const f = local(x);
      arriving.set(f, x);
      return f;
    });

  /** Images that came from inside a tool go to version 3 as well. */
  function share() {
    if (!linked) return;
    const fresh = [];
    for (const it of library.items) {
      if (idFor.has(it) || it.state === 'bad') continue;
      const known = arriving.get(it.file);
      if (known) {
        dress(it, known);
        pair(it, known.id);
      } else fresh.push(it);
    }
    if (fresh.length) {
      const ids = host.added(fresh.map((it) => it.file));
      fresh.forEach((it, i) => ids[i] && pair(it, ids[i]));
      for (const it of fresh) if (it.edits) tell(it, true);
    }
    remember();
  }
  /** Edits and names travel with the image. */
  function tell(it, always) {
    const id = idFor.get(it);
    if (!id || (!always && sent.get(it) === stamp(it))) return;
    sent.set(it, stamp(it));
    const key = it.edits?.mark?.logo;
    const logo = key && logos.get(key);
    const { name, w, h, alpha, thumbBlob } = it;
    host.changed(
      id,
      { name, w, h, alpha, edits: it.edits ? JSON.parse(JSON.stringify(it.edits)) : null },
      thumbBlob || null,
      logo ? { key, logo } : null,
    );
  }
  function forget(list) {
    for (const it of list) {
      itemFor.delete(idFor.get(it));
      idFor.delete(it);
      sent.delete(it);
      if (it.key) buried.add(it.key);
    }
    write();
  }
  on('library', share);
  on('item', (it) => it && tell(it));
  on('removed', (list) => {
    const ids = list.map((it) => idFor.get(it)).filter(Boolean);
    forget(list);
    if (ids.length) host.removed(ids);
  });
  on('restored', share);

  function link(list, trusted) {
    let before = [];
    try {
      before = JSON.parse(localStorage.getItem(PAIRS) || '[]');
    } catch {
      /* matched by name and size below */
    }
    const last = new Map(before);
    const left = new Map(list.map((x) => [x.id, x]));
    const strangers = [];
    const gone = [];
    for (const it of library.items) {
      const id = last.get(it.key);
      if (id && left.has(id)) {
        pair(it, id);
        left.delete(id);
        if (it.edits) tell(it, true);
      } else if (id === null || (id && trusted)) gone.push(it);
      else strangers.push(it);
    }
    for (const it of strangers) {
      const same = [...left.values()].find((x) => x.file.name === it.file.name && x.file.size === it.file.size);
      if (!same) continue;
      pair(it, same.id);
      left.delete(same.id);
      if (it.edits) tell(it, true);
    }
    linked = true;
    if (gone.length) drop(gone); // removed in version 3 while no tool was open
    if (left.size) addFiles(take([...left.values()]), true);
    share();
  }
  function drop(list) {
    forget(list);
    library.items = library.items.filter((it) => !list.includes(it));
    emit('library');
    emit('removed', list);
  }

  /* ---------- Look and settings ---------- */
  const SHARED = ['theme', 'accent', 'format', 'quality', 'svgSide', 'naming', 'auto', 'autoSave', 'saveAs', 'bg', 'keys', 'presets'];
  let quiet = false;
  function dressUp({ settings: s, accents, tokens }) {
    quiet = true;
    Object.assign(ACCENTS, accents);
    const changed = SHARED.filter((k) => JSON.stringify(settings[k]) !== JSON.stringify(s[k]));
    for (const k of changed) settings[k] = structuredClone(s[k]);
    applyLook();
    for (const [k, v] of Object.entries(tokens)) root.style.setProperty(k, v);
    for (const k of changed) emit('settings', k);
    quiet = false;
  }
  on('settings', (k) => {
    if (!quiet && SHARED.includes(k)) host.set({ [k]: structuredClone(settings[k]) });
  });

  /* ---------- Search, messages and keys ---------- */
  addEventListener(
    'keydown',
    (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      host.search();
    },
    true,
  );
  on('note', () => {
    const n = notes[0];
    if (n) host.note(n.text, !!n.bad);
  });

  // With nothing stored yet, the bar in Storage is a picture without a description
  new MutationObserver(() => {
    for (const bar of document.querySelectorAll('.usebar[aria-label=""]'))
      bar.setAttribute('aria-label', 'Nothing stored yet');
  }).observe($('main'), { childList: true, subtree: true });

  host.ready({
    open,
    /** Closes the tool while a version 3 screen is in front. That frees its memory, and its work is kept. */
    rest() {
      at = '';
      parkApp();
    },
    at: () => at,
    link,
    look: dressUp,
    /** Puts images into the tool that is open, or only into its library. */
    add(list, use) {
      const files = take(list);
      if (use) receive(files);
      else addFiles(files, true);
      share();
    },
    remove(ids) {
      const list = ids.map((id) => itemFor.get(id)).filter(Boolean);
      if (list.length) drop(list);
    },
    /** A key pressed while the menu around the tool has the focus. Says whether the tool used it. */
    key(init) {
      const to = document.activeElement || document.body;
      return !to.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }));
    },
    /** 2.0 brings back last time's images a moment after it starts. */
    async settled() {
      for (let i = 0; i < 60 && !Session.on && Startup.tab !== 'extra' && !Store.mem; i++) await pause(50);
    },
  });
})();
