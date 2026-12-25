/* The two WebGPU constant tables that TypeScript's own library leaves out. */
declare const GPUBufferUsage: Readonly<
  Record<'MAP_READ' | 'MAP_WRITE' | 'COPY_SRC' | 'COPY_DST' | 'STORAGE' | 'UNIFORM', number>
>;
declare const GPUMapMode: Readonly<Record<'READ' | 'WRITE', number>>;
