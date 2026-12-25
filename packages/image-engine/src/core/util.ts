export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export const newId = (): string => crypto.randomUUID();

export const fileSize = (n: number): string =>
  n < 1024
    ? `${n} B`
    : n < 1048576
      ? `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`
      : n < 1073741824
        ? `${(n / 1048576).toFixed(1)} MB`
        : `${(n / 1073741824).toFixed(2)} GB`;

type Listener<T> = (value: T) => void;

/** A small typed event source, so that the engine never needs to know about the interface. */
export class Emitter<Events extends object> {
  private listeners = new Map<keyof Events, Set<Listener<never>>>();

  on<K extends keyof Events>(name: K, listener: Listener<Events[K]>): () => void {
    let set = this.listeners.get(name);
    if (!set) this.listeners.set(name, (set = new Set()));
    set.add(listener as Listener<never>);
    return () => set.delete(listener as Listener<never>);
  }

  emit<K extends keyof Events>(name: K, value: Events[K]): void {
    this.listeners.get(name)?.forEach((listener) => (listener as Listener<Events[K]>)(value));
  }
}
