import { onLibraryChange } from './library';
import { baseOptions, ImageQueue } from './queue';
import { useSettings } from './settings';

/** Every list in the app, by key. */
export const queues = {
  convert: new ImageQueue(
    'convert',
    { do: 'Convert', doing: 'Converting', done: 'Converted', zip: 'converted', type: 'conversion' },
    baseOptions(),
  ),
};
export type QueueKey = keyof typeof queues;

const all: ImageQueue[] = Object.values(queues);

onLibraryChange(
  (gone) => all.forEach((q) => q.forget(gone)),
  (back) => all.forEach((q) => q.recall(back)),
);

// New defaults from the settings screen reach the lists that use them
useSettings.subscribe((now, before) => {
  if (now.format !== before.format) queues.convert.setOptions({ format: now.format });
  if (now.quality !== before.quality) queues.convert.setOptions({ quality: now.quality });
  if (now.naming !== before.naming)
    for (const q of all) q.store.setState((s) => ({ options: { ...s.options, naming: now.naming } }));
});
