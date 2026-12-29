import { useEffect, useMemo, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { RIG_SCALE } from '@/cats/spriteScale';
import { Canvas, Group, ImageShader, Path, Skia, useImage, Vertices, type SkPoint } from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { boneMatrices, faceMesh, skin, turnFace } from '@/cats/rig';
import { eyeEdges, mouthAt, type Edge } from '@/cats/face';
import { createCat, stepCat, stepWalk, type Attention, type CatEvent, type CatState, type Temper } from '@/cats/behaviour';
import { RIG_LASH, RIG_LID, RIG_SRC, RIGS, type RigName } from '@/cats/rigs';

const WEB = Platform.OS === 'web';

/** What the face does now: see CatState's output. */
interface Face {
  lid: number;
  joy: number;
  x: number;
  y: number;
  mouth: number;
  tongue: number;
  side: number;
}
const PLAIN: Face = { lid: 0, joy: 0, x: 0, y: 0, mouth: 0, tongue: 0, side: 0 };
/** Inside of a mouth, and a tongue: the drawings' own. */
const MOUTH = '#5E2420';
const TONGUE = '#F98B8E';

/**
 * A cat drawn as a bendable mesh at the display's frame rate: the drawing is
 * the texture, the bones move it (behaviour.ts), and eyelids are painted over
 * the eyes in the head's frame so blinks close smoothly. Lays out as the
 * drawing's own box (without the texture's transparent margin), `height` tall.
 * `event` plays something once when its id is new; `hold` eases the cat to the
 * exact drawing and keeps it there, so a drawn frame can take over unseen.
 */
export default function RigCatImpl({
  rig: name = 'sit',
  coat = 'ginger',
  height,
  temper = 'calm',
  seed = 1,
  paused = false,
  event = null,
  hold = false,
  mind,
  fallback,
  onPainted,
}: {
  rig?: RigName;
  coat?: string;
  /** the drawing's height (without the texture's margin) */
  height: number;
  temper?: Temper;
  seed?: number;
  paused?: boolean;
  event?: CatEvent | null;
  hold?: boolean;
  /** what it looks at, or the finger stroking it: read every frame, so it can change without a render */
  mind?: { value: Attention };
  /** shown until the texture has loaded */
  fallback?: ReactNode;
  /** called once the cat is on the screen: a new canvas is empty until its first drawing */
  onPainted?: () => void;
}) {
  const walking = name === 'walk';
  const rig = RIGS[name];
  const image = useImage((RIG_SRC[coat] ?? RIG_SRC.ginger)[name]);
  const skinImg = useImage((RIG_LID[coat] ?? RIG_LID.ginger)[name]);
  // fit: same box as its drawn strip; RIG_SCALE: same head size as the sitting cat (scripts/measure_sizes.py)
  const k = (height * rig.fit * (RIG_SCALE[name] ?? 1)) / (rig.h - 2 * rig.pad);
  const W = rig.w * k;
  const H = rig.h * k;

  const textures = useMemo(() => {
    const t: SkPoint[] = [];
    for (let i = 0; i < rig.pos.length; i += 2) t.push({ x: rig.pos[i], y: rig.pos[i + 1] });
    return t;
  }, [rig]);
  const rest = useMemo(() => textures.map((p) => ({ x: p.x * k, y: p.y * k })), [textures, k]);

  const temperSv = useSharedValue<Temper>(temper);
  const eventSv = useSharedValue<CatEvent | null>(event);
  const holdSv = useSharedValue(hold);
  useEffect(() => {
    temperSv.set(temper);
  }, [temper, temperSv]);
  useEffect(() => {
    eventSv.set(event);
  }, [event, eventSv]);
  useEffect(() => {
    holdSv.set(hold);
  }, [hold, holdSv]);
  const state = useSharedValue<CatState | null>(null);
  const verts = useSharedValue<SkPoint[]>(rest);
  const faceSv = useSharedValue(PLAIN);
  const face = useMemo(() => faceMesh(rig), [rig]);
  const head = useSharedValue<number[]>([1, 0, 0, 1, 0, 0]);

  const frames = useFrameCallback((f) => {
    'worklet';
    let s = state.value;
    if (!s) {
      s = createCat(rig, seed);
      state.value = s;
    }
    if (holdSv.value && s.live === 0) return; // at the drawn pose, waiting behind a drawing
    const dt = (f.timeSincePreviousFrame ?? 16) / 1000;
    if (walking) stepWalk(s, dt);
    else stepCat(s, dt, temperSv.value, eventSv.value, holdSv.value, mind ? mind.value : null);
    const m = boneMatrices(rig.bones, s.pose);
    const flat: number[] = new Array(rig.pos.length);
    skin(rig, m, k, flat);
    if (s.faceX !== 0 || s.faceY !== 0) turnFace(face, m, s.idx[3], s.faceX, s.faceY, k, flat);
    const pts: SkPoint[] = new Array(flat.length / 2);
    for (let i = 0; i < pts.length; i++) pts[i] = { x: flat[i * 2], y: flat[i * 2 + 1] };
    verts.value = pts;
    faceSv.value = { lid: s.lid, joy: s.joy, x: s.faceX, y: s.faceY, mouth: s.mouth, tongue: s.tongue, side: s.side };
    const q = s.idx[3] * 6;
    head.value = [m[q], m[q + 1], m[q + 2], m[q + 3], m[q + 4], m[q + 5]];
  }, !paused);
  // paused (a hidden tab, reduced motion): no frame callback at all
  useEffect(() => {
    frames.setActive(!paused);
  }, [frames, paused]);

  // eyelids: the closed-eye skin (same mesh, eyes painted over in fur) shows through each lid's shape — the part of the
  // eye above the lid's edge, and below the cheek's when it smiles — so lids match the face's colour and shading exactly
  const open = useMemo(() => {
    const none = Skia.PathBuilder.Make().build();
    return { shape: none, lash: none, a: 0, lips: none, smile: 0, mouth: none, tongue: none };
  }, []);
  const marks = useDerivedValue(() => {
    const f = faceSv.value;
    if (!rig.eyes.length || (f.lid < 0.02 && f.joy < 0.02 && f.mouth < 0.02 && f.tongue < 0.02)) return open; // most frames: nothing new to build (and on the web Skia's shapes are only freed by hand)
    const hm = head.value;
    const mat = [hm[0] * k, hm[2] * k, (hm[4] + hm[0] * f.x + hm[2] * f.y) * k, hm[1] * k, hm[3] * k, (hm[5] + hm[1] * f.x + hm[3] * f.y) * k, 0, 0, 1];
    const shape = Skia.PathBuilder.Make();
    const lash = Skia.PathBuilder.Make();
    const side = (e: Edge, far: number) => Skia.PathBuilder.Make().moveTo(e.x0, far).lineTo(e.x1, far).lineTo(e.x1, e.y1).quadTo(e.cx, e.cy, e.x0, e.y0).close().build();
    const at = mouthAt(rig.eyes);
    for (const e of rig.eyes) {
      const { upper, lower, lash: line } = eyeEdges(e, f.lid, f.joy, e.x + e.w / 2 > at.x ? 1 : -1);
      const oval = Skia.PathBuilder.Make().addOval({ x: e.x - 4, y: e.y - 4, width: e.w + 8, height: e.h + 8 }).build();
      for (const part of [side(upper, e.y - 9), lower ? side(lower, e.y + e.h + 9) : null]) {
        if (!part) continue;
        const both = Skia.Path.MakeFromOp(part, oval, 1 /* intersect */);
        if (both) shape.addPath(both);
        if (WEB) [part, both].forEach((p) => p?.dispose?.());
      }
      if (WEB) oval.dispose?.();
      lash.moveTo(line.x0, line.y0).quadTo(line.cx, line.cy, line.x1, line.y1);
    }
    // the mouth: a small "w" while it smiles, an open one, a tongue
    const lips = Skia.PathBuilder.Make();
    if (f.joy > 0.02) {
      const w = 9 + 2 * f.joy;
      lips.moveTo(at.x - 2 * w, at.y + 1).quadTo(at.x - w, at.y + 13 * f.joy, at.x, at.y);
      lips.moveTo(at.x + 2 * w, at.y + 1).quadTo(at.x + w, at.y + 13 * f.joy, at.x, at.y); // two strokes: their round ends make the join
    }
    const mouth = Skia.PathBuilder.Make();
    if (f.mouth > 0.02) {
      const w = 8 + 11 * f.mouth;
      const h = 33 * f.mouth;
      mouth
        .moveTo(at.x - w, at.y + 0.22 * h)
        .quadTo(at.x - w * 0.7, at.y - 2, at.x, at.y - 2)
        .quadTo(at.x + w * 0.7, at.y - 2, at.x + w, at.y + 0.22 * h)
        .quadTo(at.x + w * 0.95, at.y + h, at.x, at.y + h)
        .quadTo(at.x - w * 0.95, at.y + h, at.x - w, at.y + 0.22 * h)
        .close();
    }
    const tongue = Skia.PathBuilder.Make();
    if (f.mouth > 0.02) tongue.addOval({ x: at.x - 4 - 7 * f.mouth, y: at.y + 18 * f.mouth, width: 8 + 14 * f.mouth, height: 11 * f.mouth });
    else if (f.tongue > 0.02) {
      // out from under the lip: rounder in the middle, further along the lip as it goes to a side
      const x = at.x + 13 * f.side;
      const y = at.y + 4 - 2.5 * Math.abs(f.side);
      const h = 20 * f.tongue;
      tongue
        .moveTo(x - 8.5, y - 1)
        .quadTo(x - 10 + 4 * f.side, y + h, x + 3 * f.side, y + h)
        .quadTo(x + 10 + 4 * f.side, y + h, x + 8.5, y - 1)
        .close();
    }
    const now = {
      shape: shape.transform(mat).build(),
      lash: lash.transform(mat).build(),
      a: Math.max(0, Math.min(1, (Math.max(f.lid, f.joy) - 0.3) / 0.3)),
      lips: lips.transform(mat).build(),
      smile: Math.min(1, f.joy * 1.4),
      mouth: mouth.transform(mat).build(),
      tongue: tongue.transform(mat).build(),
    };
    if (WEB) [shape, lash, lips, mouth, tongue].forEach((b) => b.dispose?.());
    return now;
  });
  const lidShape = useDerivedValue(() => marks.value.shape);
  const lashPath = useDerivedValue(() => marks.value.lash);
  const lashA = useDerivedValue(() => marks.value.a);
  const lipsPath = useDerivedValue(() => marks.value.lips);
  const lipsA = useDerivedValue(() => marks.value.smile);
  const mouthPath = useDerivedValue(() => marks.value.mouth);
  const tonguePath = useDerivedValue(() => marks.value.tongue);
  const lashColor = RIG_LASH[coat] ?? RIG_LASH.ginger;
  const lashW = lashColor === RIG_LASH.ginger ? Math.max(1.2, 3.2 * k) : Math.max(1.6, 4 * k); // the pale lash of the black coats needs more

  const drawn = !!image && !!skinImg;
  useEffect(() => {
    if (!drawn || !onPainted) return;
    let r = requestAnimationFrame(() => (r = requestAnimationFrame(onPainted))); // drawn in the first frame, shown by the second
    return () => cancelAnimationFrame(r);
  }, [drawn, onPainted]);

  if (!image || !skinImg) return <>{fallback ?? (onPainted ? null : <Canvas style={{ width: W, height: H, margin: -rig.pad * k }} />)}</>;
  return (
    <Canvas style={{ width: W, height: H, margin: -rig.pad * k }}>
      {rig.under.length ? (
        <Vertices vertices={verts} textures={textures} indices={rig.under}>
          <ImageShader image={image} tx="decal" ty="decal" />
        </Vertices>
      ) : null}
      <Vertices vertices={verts} textures={textures} indices={rig.tri}>
        <ImageShader image={image} tx="decal" ty="decal" />
      </Vertices>
      {skinImg ? (
        <Group clip={lidShape}>
          <Vertices vertices={verts} textures={textures} indices={rig.tri}>
            <ImageShader image={skinImg} tx="decal" ty="decal" />
          </Vertices>
        </Group>
      ) : null}
      <Path path={lashPath} style="stroke" strokeWidth={lashW} strokeCap="round" color={lashColor} opacity={lashA} />
      {rig.eyes.length ? (
        <>
          <Path path={mouthPath} color={MOUTH} />
          <Path path={mouthPath} style="stroke" strokeWidth={lashW * 0.8} color={lashColor} />
          <Path path={tonguePath} color={TONGUE} />
          <Path path={tonguePath} style="stroke" strokeWidth={lashW * 0.6} color={lashColor} />
          <Path path={lipsPath} style="stroke" strokeWidth={lashW * 0.75} strokeCap="round" color={lashColor} opacity={lipsA} />
        </>
      ) : null}
    </Canvas>
  );
}
