/**
 * Ready-made Lottie scenes. Each file has had its After Effects expressions
 * baked into plain keyframes (sampled frame by frame from lottie-web), because
 * the iOS and Android players ignore expressions.
 */
export const SCENES = {
  /** A tuxedo cat on its back on a cushion, batting a ball of yarn. 1080×1080, 30 fps, 3 s loop. */
  playing: {
    source: require('../../assets/lottie/cats-playing.json'),
    /** Visible drawing as fractions of the canvas: [left, top, right, bottom]. */
    crop: [0.17, 0.19, 0.83, 0.75] as [number, number, number, number],
    label: 'A cat playing with a ball of yarn',
  },
} as const;

export type Scene = keyof typeof SCENES;
