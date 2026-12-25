import { create } from 'zustand';

/** Which parts of the shell are open. */
export const useShell = create<{ search: boolean; menu: boolean; keys: boolean }>()(() => ({
  search: false,
  menu: false,
  keys: false,
}));
export const openSearch = (): void => useShell.setState({ search: true });
export const openKeys = (): void => useShell.setState({ keys: true });
export const setMenu = (menu: boolean): void => useShell.setState({ menu });
