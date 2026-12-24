import { useEffect, useMemo, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { RIG_SCALE } from '@/cats/spriteScale';
import { Canvas, Group, ImageShader, Path, Skia, useImage, Vertices, type SkPoint } from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { boneMatrices, skin } from '@/cats/rig';
import { createCat, stepCat, stepWalk, type CatEvent, type CatState, type Temper } from '@/cats/behaviour';
import { RIG_LASH, RIG_LID, RIG_SRC, RIGS, type RigName } from '@/cats/rigs';

const WEB = Platform.OS === 'web';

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
  const lid = useSharedValue(0);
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
    else stepCat(s, dt, temperSv.value, eventSv.value, holdSv.value);
    const m = boneMatrices(rig.bones, s.pose);
    const flat: number[] = new Array(rig.pos.length);
    skin(rig, m, k, flat);
    const pts: SkPoint[] = new Array(flat.length / 2);
    for (let i = 0; i < pts.length; i++) pts[i] = { x: flat[i * 2], y: flat[i * 2 + 1] };
    verts.value = pts;
    lid.value = s.lid;
    const q = s.idx[3] * 6;
    head.value = [m[q], m[q + 1], m[q + 2], m[q + 3], m[q + 4], m[q + 5]];
  }, !paused);
  // paused (a hidden tab, reduced motion): no frame callback at all
  useEffect(() => {
    frames.setActive(!paused);
  }, [frames, paused]);

  // eyelids: the closed-eye skin (same mesh, eyes painted over in fur) shows through each lid's shape — the
  // part of the eye above the lid's edge — so lids match the face's colour and shading exactly
  const open = useMemo(() => {
    const none = Skia.PathBuilder.Make().build();
    return { shape: none, lash: none, a: 0 };
  }, []);
  const lids = useDerivedValue(() => {
    const L = lid.value;
    if (L < 0.02) return open; // most frames: nothing new to build (and on the web Skia's shapes are only freed by hand)
    const hm = head.value;
    const mat = [hm[0] * k, hm[2] * k, hm[4] * k, hm[1] * k, hm[3] * k, hm[5] * k, 0, 0, 1];
    const shape = Skia.PathBuilder.Make();
    const lash = Skia.PathBuilder.Make();
    for (const e of rig.eyes) {
      const ye = e.y + e.h * Math.min(1.08, L * 1.08);
      // on its way down the lid's edge arches (sagging, it left two sharp corners of eye: a glare); shut, it smiles
      const smile = L < 0.7 ? -1 : -1 + (2 * (Math.min(1, L) - 0.7)) / 0.3;
      const bow = e.h * 0.16 * Math.min(1, L * 1.5) * smile;
      const inset = e.w * 0.08;
      // lid = eye oval ∩ above the edge curve; built as the oval's top arc down to the edge curve
      const cx = e.x + e.w / 2;
      const top = Skia.PathBuilder.Make()
        .moveTo(e.x - 3, e.y - 3)
        .lineTo(e.x + e.w + 3, e.y - 3)
        .lineTo(e.x + e.w + 3, ye - bow)
        .quadTo(cx, ye + bow, e.x - 3, ye - bow)
        .close()
        .build();
      const oval = Skia.PathBuilder.Make().addOval({ x: e.x - 4, y: e.y - 4, width: e.w + 8, height: e.h + 8 }).build();
      const both = Skia.Path.MakeFromOp(top, oval, 1 /* intersect */);
      if (both) shape.addPath(both);
      if (WEB) [top, oval, both].forEach((p) => p?.dispose?.());
      lash.moveTo(e.x + e.w - inset, ye - bow * 0.9).quadTo(cx, ye + bow, e.x + inset, ye - bow * 0.9);
    }
    const now = { shape: shape.transform(mat).build(), lash: lash.transform(mat).build(), a: Math.max(0, Math.min(1, (L - 0.18) / 0.3)) };
    if (WEB) [shape, lash].forEach((b) => b.dispose?.());
    return now;
  });
  const lidShape = useDerivedValue(() => lids.value.shape);
  const lashPath = useDerivedValue(() => lids.value.lash);
  const lashA = useDerivedValue(() => lids.value.a);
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
    </Canvas>
  );
}
