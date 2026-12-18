import type { ReactNode } from 'react';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import type RigCatImpl from './RigCatImpl';

export type RigCatProps = Parameters<typeof RigCatImpl>[0];

/**
 * canvaskit.wasm sits at the site's root folder: '/' locally, the base path on GitHub Pages ('/purrventory',
 * app.json experiments.baseUrl, inlined by Expo as EXPO_BASE_URL), or beside index.html when a <base> pins it
 * (the hosted preview).
 */
const locateFile = (file: string) =>
  document.querySelector('base') ? new URL(file, document.baseURI).href : `${(process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '')}/${file}`;

/** The bendable cat on web: loads Skia (CanvasKit, from the site's own folder) first, showing `fallback` meanwhile. */
export function RigCat({ fallback, ...props }: RigCatProps & { fallback?: ReactNode }) {
  return (
    <WithSkiaWeb
      getComponent={() => import('./RigCatImpl')}
      fallback={fallback ?? null}
      opts={{ locateFile }}
      componentProps={props}
    />
  );
}
