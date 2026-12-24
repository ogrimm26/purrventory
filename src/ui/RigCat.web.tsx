import { Component, type ReactNode } from 'react';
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

/** Set once Skia has failed here: every other cat then goes straight to its drawing. */
let noSkia = false;

/** Skia throws where the browser has no WebGL (or its download fails), and an uncaught error blanks the whole app. */
class DrawnInstead extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: noSkia };
  static getDerivedStateFromError() {
    noSkia = true;
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** The bendable cat on web: loads Skia (CanvasKit, from the site's own folder) first, showing `fallback` meanwhile, or for good without WebGL. */
export function RigCat({ fallback = null, ...props }: RigCatProps & { fallback?: ReactNode }) {
  return (
    <DrawnInstead fallback={fallback}>
      <WithSkiaWeb getComponent={() => import('./RigCatImpl')} fallback={fallback} opts={{ locateFile }} componentProps={props} />
    </DrawnInstead>
  );
}
