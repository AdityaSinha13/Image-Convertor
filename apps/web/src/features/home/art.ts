/* Pictures on the home page, by name. The build gives each one an address that changes when the picture does. */
const files = import.meta.glob<string>('@/assets/home/*.webp', { eager: true, query: '?url', import: 'default' });

export const art = (name: string): string => {
  const url = Object.entries(files).find(([path]) => path.endsWith(`/${name}.webp`))?.[1];
  if (!url) throw new Error(`There is no home page picture called ${name}`);
  return url;
};
