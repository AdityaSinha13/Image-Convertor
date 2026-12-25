import { useEffect } from 'react';
import { say } from '@/stores/notes';

export function usePageTitle(name: string): void {
  useEffect(() => {
    document.title = `${name} | PixelVolt`;
    scrollTo(0, 0);
    say(name);
  }, [name]);
}
