'use strict';
/* Settings live in the database. A small copy stays in localStorage only so the right theme is there before the first paint. */

const SettingsRepo = {
  save: debounce(() => Store.put('userSettings', { id: 'main', theme: settings.theme, preferences: Object.fromEntries(Object.entries(settings).filter(([k]) => !['theme', 'presets', 'performance', 'keys'].includes(k))), shortcuts: { singleKeys: settings.keys }, exportPresets: settings.presets, performanceSettings: settings.performance, updatedAt: Date.now() }).catch(() => {}), 300),
  // If the quick copy is missing (cleared, or a restored backup), the database fills it in
  async load(force) {
    if (!force && localCopy) return this.save(); const r = await Store.get('userSettings', 'main'); if (!r) return this.save();
    const v = { ...r.preferences, theme: r.theme, keys: r.shortcuts?.singleKeys, presets: r.exportPresets, performance: r.performanceSettings }; for (const k in DEFAULTS) if (typeof v[k] === typeof DEFAULTS[k] && Array.isArray(v[k]) === Array.isArray(DEFAULTS[k])) setting(k, v[k]);
  },
};
on('settings', () => SettingsRepo.save());
