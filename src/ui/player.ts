import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { LATE, type Sfx } from './soundRules';

/** Plays the sounds in the phone apps (browsers: player.web.ts). Anything that goes wrong is silence, never an error. */
type Files = Record<Sfx, number>;

let files: Files | null = null;
let wanted = false;
let begun = false;
const players: Partial<Record<Sfx, AudioPlayer>> = {};

function playerOf(name: Sfx): AudioPlayer {
  let p = players[name];
  if (!p) {
    p = createAudioPlayer(files![name], { updateInterval: 60_000 }); // nobody watches its progress
    p.shouldCorrectPitch = false; // faster is higher, as with a real voice
    players[name] = p;
  }
  return p;
}

/** Players are made before they are needed, one after another, so neither the app's start nor the first tap waits for them. */
function makeAhead() {
  const left = Object.keys(files!) as Sfx[];
  const next = () => {
    const name = left.shift();
    if (!name || !wanted) return void (begun = !name);
    try {
      playerOf(name);
    } catch {
      return;
    }
    setTimeout(next, 50);
  };
  // quiet when the phone is on silent, and the person's music plays on
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  setTimeout(next, 800);
}

export function setUp(sources: Record<Sfx, unknown>) {
  files = sources as Files;
}

/** The switch in Settings: off stops what is playing. */
export function allow(on: boolean) {
  if (wanted === on) return;
  wanted = on;
  if (on && !begun) {
    begun = true;
    makeAhead();
  }
  if (!on)
    for (const p of Object.values(players)) {
      try {
        if (p.playing) p.pause();
      } catch {
        /* already gone */
      }
    }
}

export function play(name: Sfx, rate = 1, patience = LATE) {
  if (!wanted || !files) return;
  try {
    const p = playerOf(name);
    if (name === 'purr' && p.playing) return; // stroked again: it purrs on
    const asked = Date.now();
    const go = () => {
      if (!wanted || Date.now() - asked > patience) return;
      p.setPlaybackRate(rate);
      p.play();
    };
    if (p.currentTime > 0) p.seekTo(0, 0, 0).then(go).catch(() => {});
    else go();
  } catch {
    /* a sound is a nicety */
  }
}
