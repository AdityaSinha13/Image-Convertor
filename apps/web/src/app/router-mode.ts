/** True for copies that run from any plain file host, where addresses look like /#/app. */
export const usesHash = import.meta.env.VITE_ROUTER === 'hash';
