import { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';
import { artSvg, type Art } from './sparkArt';
import { framesOf, type Actor, type Pose } from './sparkPlan';
import { setBurstHost, setWindow, type Spot } from './spark';
import { C } from './theme';

/**
 * Bursts in a browser: plain elements over the page, moved by the browser itself (Web Animations: transform and opacity
 * only), so not one of our components draws a frame for them. The elements are kept and used again.
 */
const free: HTMLElement[] = [];
const busy: { el: HTMLElement; run: Animation }[] = [];
/** Never more than this in the air: the oldest make room. */
const MOST = 72;
let layer: HTMLElement | null = null;

const css = (p: Pose) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.turn.toFixed(1)}deg) scale(${p.sx.toFixed(3)},${p.sy.toFixed(3)})`;
const pictures = new Map<string, string>();
function picture(art: Art) {
  const svg = artSvg(art, C.catLine);
  let url = pictures.get(svg);
  if (!url) {
    if (pictures.size > 120) pictures.clear();
    pictures.set(svg, (url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`));
  }
  return url;
}

function put(at: Spot, a: Actor) {
  if (busy.length >= MOST) busy[0].run.finish();
  const el = free.pop() ?? document.createElement('div');
  const [px, py] = a.pivot ?? [0.5, 0.5];
  el.style.cssText = `position:absolute;left:${at.x - a.w / 2}px;top:${at.y - a.h / 2}px;width:${a.w}px;height:${a.h}px;transform-origin:${px * 100}% ${py * 100}%;background:${picture(a.art)} center/100% 100% no-repeat;opacity:0`;
  layer!.appendChild(el); // in the order of the cast: what comes later lies on top
  const run = el.animate(
    framesOf(a).map(({ offset, pose }) => ({ offset, transform: css(pose), opacity: pose.seen })),
    { duration: a.ms, delay: a.at },
  );
  const me = { el, run };
  busy.push(me);
  run.onfinish = run.oncancel = () => {
    const i = busy.indexOf(me);
    if (i < 0) return;
    busy.splice(i, 1);
    el.remove();
    free.push(el);
  };
}

function show(at: Spot, cast: Actor[]) {
  if (document.hidden) return;
  if (!layer) {
    layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    // over the sheets too (react-native-web's Modal is at 9999); it never takes a touch
    layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:10000;contain:strict';
  }
  if (!layer.isConnected) document.body.appendChild(layer);
  cast.forEach((a) => put(at, a));
}

export function BurstHost() {
  const { width, height } = useWindowDimensions();
  useEffect(() => setWindow(width, height), [width, height]);
  useEffect(() => setBurstHost(show), []);
  return null;
}
