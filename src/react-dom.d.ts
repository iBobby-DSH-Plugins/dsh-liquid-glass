/** Minimal host-provided React DOM surface used by the Web lens commit. */
declare module 'react-dom' {
  export function flushSync<R>(callback: () => R): R;
}
