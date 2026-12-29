/**
 * Bendable cats: a drawn pose as a skinned triangle mesh (data from
 * scripts/build_rigs.py). Each bone turns, scales and shifts about its own
 * pivot, carrying its children; every mesh point follows a blend of up to
 * three bones. Everything here is plain arithmetic marked as worklets, so it
 * runs on the UI thread at the display's frame rate.
 */
export interface RigBone {
  name: string;
  parent: number;
  x: number;
  y: number;
}
export interface RigEye {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface RigData {
  sprite: number;
  w: number;
  h: number;
  /** transparent margin around the drawing, texture pixels */
  pad: number;
  /** scale that matches the drawn strip's size at the same box height */
  fit: number;
  bones: RigBone[];
  /** rest positions, x,y pairs (texture pixels) */
  pos: number[];
  /** triangles, three vertex indices each */
  tri: number[];
  /** triangles drawn underneath (uncut, where parts were cut apart), to fill seams */
  under: number[];
  /** per vertex: three bone indices and three weights */
  bi: number[];
  bw: number[];
  eyes: RigEye[];
  /** eyelid colour per coat, one per eye */
  lids: Record<string, string[]>;
}

/** Per-bone pose: rotation (radians), scale and shift, all about the bone's pivot. */
export interface Pose {
  rot: number[];
  sx: number[];
  sy: number[];
  tx: number[];
  ty: number[];
}

export function restPose(n: number): Pose {
  'worklet';
  const z: number[] = [];
  const o: number[] = [];
  for (let i = 0; i < n; i++) {
    z.push(0);
    o.push(1);
  }
  return { rot: z.slice(), sx: o.slice(), sy: o.slice(), tx: z.slice(), ty: z.slice() };
}

/** World matrices [a, b, c, d, e, f] per bone: x' = a·x + c·y + e, y' = b·x + d·y + f (rest → posed). */
export function boneMatrices(bones: RigBone[], p: Pose): number[] {
  'worklet';
  const m: number[] = new Array(bones.length * 6);
  for (let i = 0; i < bones.length; i++) {
    const { x: px, y: py, parent } = bones[i];
    const cs = Math.cos(p.rot[i]);
    const sn = Math.sin(p.rot[i]);
    // local = T(p + t) · R · S · T(-p)
    const a = cs * p.sx[i];
    const b = sn * p.sx[i];
    const c = -sn * p.sy[i];
    const d = cs * p.sy[i];
    const e = px + p.tx[i] - (a * px + c * py);
    const f = py + p.ty[i] - (b * px + d * py);
    if (parent < 0) {
      m[i * 6] = a;
      m[i * 6 + 1] = b;
      m[i * 6 + 2] = c;
      m[i * 6 + 3] = d;
      m[i * 6 + 4] = e;
      m[i * 6 + 5] = f;
    } else {
      const k = parent * 6;
      const A = m[k];
      const B = m[k + 1];
      const C = m[k + 2];
      const D = m[k + 3];
      const E = m[k + 4];
      const F = m[k + 5];
      m[i * 6] = A * a + C * b;
      m[i * 6 + 1] = B * a + D * b;
      m[i * 6 + 2] = A * c + C * d;
      m[i * 6 + 3] = B * c + D * d;
      m[i * 6 + 4] = A * e + C * f + E;
      m[i * 6 + 5] = B * e + D * f + F;
    }
  }
  return m;
}

/** Posed vertex positions, x,y pairs, scaled by `k`. */
export function skin(rig: RigData, m: number[], k: number, out: number[]): number[] {
  'worklet';
  const n = rig.pos.length / 2;
  for (let v = 0; v < n; v++) {
    const x = rig.pos[v * 2];
    const y = rig.pos[v * 2 + 1];
    let X = 0;
    let Y = 0;
    for (let j = 0; j < 3; j++) {
      const w = rig.bw[v * 3 + j];
      if (w <= 0) continue;
      const q = rig.bi[v * 3 + j] * 6;
      X += w * (m[q] * x + m[q + 2] * y + m[q + 4]);
      Y += w * (m[q + 1] * x + m[q + 3] * y + m[q + 5]);
    }
    out[v * 2] = X * k;
    out[v * 2 + 1] = Y * k;
  }
  return out;
}

export function boneIndex(rig: RigData, name: string): number {
  'worklet';
  for (let i = 0; i < rig.bones.length; i++) if (rig.bones[i].name === name) return i;
  return -1;
}

/** Mesh points that carry the face, and how far each goes along when it slides over the head (0 to 1). */
export interface FaceMesh {
  at: number[];
  w: number[];
}
const fade = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return 1 - c * c * (3 - 2 * c);
};
/**
 * Eyes, nose and mouth move as one (so nothing in them bends), and the fur between them and the head's outline gives
 * way, which reads as the head turning. Empty for a cat without open eyes.
 */
export function faceMesh(rig: RigData): FaceMesh {
  const mesh: FaceMesh = { at: [], w: [] };
  if (rig.eyes.length < 2) return mesh;
  const left = Math.min(...rig.eyes.map((e) => e.x));
  const right = Math.max(...rig.eyes.map((e) => e.x + e.w));
  const top = Math.min(...rig.eyes.map((e) => e.y));
  const foot = Math.max(...rig.eyes.map((e) => e.y + e.h)) + 14; // the mouth is just under the eyes
  const cx = (left + right) / 2;
  const cy = (top + foot) / 2;
  const head = boneIndex(rig, 'head');
  for (let v = 0; v < rig.pos.length / 2; v++) {
    let held = 0;
    for (let j = 0; j < 3; j++) if (rig.bi[v * 3 + j] === head) held += rig.bw[v * 3 + j];
    const w = Math.min(1, held * 1.15) * fade((Math.abs(rig.pos[v * 2] - cx) - (right - left) / 2) / 28) * fade((Math.abs(rig.pos[v * 2 + 1] - cy) - (foot - top) / 2) / 26);
    if (w < 0.01) continue;
    mesh.at.push(v);
    mesh.w.push(w);
  }
  return mesh;
}

/** Slide the face by x, y (texture px, along the head as `m` has turned it) on the posed points `out`. */
export function turnFace(face: FaceMesh, m: number[], head: number, x: number, y: number, k: number, out: number[]): void {
  'worklet';
  const q = head * 6;
  const dx = (m[q] * x + m[q + 2] * y) * k;
  const dy = (m[q + 1] * x + m[q + 3] * y) * k;
  for (let i = 0; i < face.at.length; i++) {
    const v = face.at[i] * 2;
    out[v] += dx * face.w[i];
    out[v + 1] += dy * face.w[i];
  }
}
