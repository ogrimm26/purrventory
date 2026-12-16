import type { ReactNode } from 'react';
import RigCatImpl from './RigCatImpl';

export type RigCatProps = Parameters<typeof RigCatImpl>[0];

/** The bendable cat (native: Skia is built in, so `fallback` is never needed). */
export function RigCat({ fallback, ...props }: RigCatProps & { fallback?: ReactNode }) {
  return <RigCatImpl {...props} />;
}
