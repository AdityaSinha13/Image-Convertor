import { useId } from 'react';
import { cn } from '@/lib/cn';

export function LogoMark({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 66 66" aria-hidden className={cn('size-7 shrink-0', className)}>
      <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
        <stop offset="0" stopColor="#e05cff" />
        <stop offset=".45" stopColor="#9a3dff" />
        <stop offset="1" stopColor="#6a4bff" />
      </linearGradient>
      <g fill={`url(#${id})`}>
        <path d="M25 5h20.500C57 5 62.800 12.300 60.700 23.300 58.600 34.300 49.800 41.800 38 41.800H30.500L34.600 31H39.500c4.700 0 8.200-2.500 9-6.900.9-4.700-1.600-7.600-6.300-7.600H29c-4.300 0-7 1.700-8.900 5.800L17.200 28.600 5.500 35.300 13 14.500C15.300 8.200 18.900 5 25 5Z" />
        <path d="M31.500 22.300 26.300 36.200h5.900L8.300 61.500 14.700 42.300H5.800l1.500-4.500Z" />
      </g>
    </svg>
  );
}
