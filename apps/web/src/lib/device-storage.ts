import { useQuery } from '@tanstack/react-query';

/** What this browser says PixelVolt takes up on this device. Null when it does not say. */
export const useDeviceStorage = () =>
  useQuery({
    queryKey: ['device-storage'],
    queryFn: async () => {
      const e = await navigator.storage?.estimate?.();
      return e?.usage == null || !e.quota ? null : { used: e.usage, of: e.quota };
    },
    staleTime: 5000,
    refetchOnMount: 'always',
  });
