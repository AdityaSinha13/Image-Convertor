import { useCallback, useEffect } from 'react';
import { useIntake } from '@/stores/intake';
import { queues } from '@/stores/queues';
import { useSettings } from '@/stores/settings';
import { ConverterOptions } from './ConverterOptions';
import { QueueScreen } from './QueueScreen';

const queue = queues.convert;

export function Converter() {
  const take = useCallback((ids: string[]) => {
    queue.add(ids);
    if (useSettings.getState().auto) queue.start();
  }, []);

  // While this screen is open, new images go straight onto its list
  useEffect(() => {
    useIntake.setState({ taker: take });
    return () => useIntake.setState((s) => (s.taker === take ? { taker: null } : s));
  }, [take]);

  return (
    <QueueScreen
      queue={queue}
      onImages={take}
      emptyTitle="Drop images to convert"
      emptyText="JPG, PNG, WebP, HEIC, AVIF, TIFF, GIF, BMP and SVG. You can also paste, or add a whole folder."
      options={<ConverterOptions queue={queue} />}
    />
  );
}
