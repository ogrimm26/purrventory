import { Component, useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { WithSkiaWeb } from '@shopify/react-native-skia/lib/module/web';
import type RigCatImpl from './RigCatImpl';
import { useOnStage } from './companionState';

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

/** On "data saver" the drawing stays: the living cat's engine is an 8 MB download. */
const saving = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** The page has slid in by now: only then is the living cat made, so that work can't stutter the slide. */
const SETTLE = 340;

/**
 * The bendable cat on web. Each one holds a WebGL context, and Chrome on Android keeps 8 at most: past that it blanks
 * the oldest. So only a cat on the screen in front has one. Its drawing (`fallback`) stands in the same place until the
 * canvas has really painted (a new canvas is empty for a frame or more), and again if the canvas is ever lost.
 */
export function RigCat({ fallback = null, ...props }: RigCatProps & { fallback?: ReactNode }) {
  const seen = useOnStage();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [live, setLive] = useState(false);
  const [painted, setPainted] = useState(false);
  const [lap, setLap] = useState(0);
  if (!seen && (live || painted)) {
    setLive(false);
    setPainted(false);
  }
  useEffect(() => {
    if (!seen || lap > 3 || saving()) return; // lost over and over: the drawing stays
    const t = setTimeout(() => setLive(true), SETTLE);
    return () => clearTimeout(t);
  }, [seen, lap]);
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    if (!live || !el) return;
    const lost = () => {
      setPainted(false);
      setLive(false);
      setLap((n) => n + 1);
    };
    el.addEventListener('webglcontextlost', lost, true); // it doesn't bubble
    return () => el.removeEventListener('webglcontextlost', lost, true);
  }, [live]);
  // scrolled out of sight it needn't move
  const [near, setNear] = useState(true);
  useEffect(() => {
    const el = box.current as unknown as HTMLElement | null;
    if (!live || !el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((e) => setNear(e[e.length - 1].isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [live]);
  const onPainted = useCallback(() => setPainted(true), []);
  return (
    <View ref={box}>
      <View style={painted ? { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', opacity: 0 } : undefined}>{fallback}</View>
      {live ? (
        <View style={painted ? undefined : { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
          <DrawnInstead fallback={null}>
            <WithSkiaWeb getComponent={() => import('./RigCatImpl')} fallback={null} opts={{ locateFile }} componentProps={{ ...props, paused: props.paused || !near, onPainted }} />
          </DrawnInstead>
        </View>
      ) : null}
    </View>
  );
}
