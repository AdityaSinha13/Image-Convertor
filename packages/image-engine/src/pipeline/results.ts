import type { SourceImage } from '../core/source';

export interface Output {
  blob: Blob;
  w: number;
  h: number;
  /** The quality that was used. Missing when the file was kept as it is. */
  q?: number;
  /** The original already met every setting, so it was not made again. */
  kept?: boolean;
  note: string;
}

type Keyed = Pick<SourceImage, 'id' | 'rev'>;

/** Finished files, so that going back to earlier settings is instant. Old ones make room for new ones. */
class Results {
  private map = new Map<string, Output>();
  private bytes = 0;
  constructor(
    private readonly max = 256 * 1048576,
    private readonly most = 600,
  ) {}

  private key = (it: Keyed, options: object) => `${it.id}/${it.rev}/${JSON.stringify(options)}`;

  get(it: Keyed, options: object): Output | undefined {
    const k = this.key(it, options);
    const r = this.map.get(k);
    if (!r) return undefined;
    this.map.delete(k);
    this.map.set(k, r);
    return r;
  }

  put(it: Keyed, options: object, r: Output): Output {
    const k = this.key(it, options);
    this.drop(k);
    if (r.blob.size < this.max / 8) {
      this.map.set(k, r);
      this.bytes += r.blob.size;
      while (this.bytes > this.max || this.map.size > this.most) this.drop(this.map.keys().next().value!);
    }
    return r;
  }

  private drop(k: string): void {
    const r = this.map.get(k);
    if (!r) return;
    this.bytes -= r.blob.size;
    this.map.delete(k);
  }

  forget(ids: string[]): void {
    for (const id of ids) for (const k of [...this.map.keys()]) if (k.startsWith(id + '/')) this.drop(k);
  }

  clear(): void {
    this.map.clear();
    this.bytes = 0;
  }

  get stats() {
    return { files: this.map.size, bytes: this.bytes };
  }
}

export const results = new Results();
