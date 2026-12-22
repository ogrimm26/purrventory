/**
 * Time for the cats' choreography. A move asks for a turn (`start`), waits with
 * `sleep`, and after every wait checks that the turn is still its own: stopping
 * the clock (another move, a hidden screen, an unmount) ends every wait at once
 * and leaves no timer behind.
 */
export interface CatClock {
  /** Begin something new; whatever ran before is over. The answer says whether this turn still holds. */
  start: () => () => boolean;
  sleep: (ms: number) => Promise<void>;
  /** End the current waits early; the turn goes on. */
  skip: () => void;
  stop: () => void;
}

export function catClock(): CatClock {
  let turn = 0;
  const waits = new Map<ReturnType<typeof setTimeout>, () => void>();
  const skip = () => {
    const ends = [...waits];
    waits.clear();
    for (const [t, done] of ends) {
      clearTimeout(t);
      done();
    }
  };
  const stop = () => {
    turn += 1;
    skip();
  };
  return {
    start: () => {
      stop();
      const mine = turn;
      return () => mine === turn;
    },
    sleep: (ms) =>
      new Promise((done) => {
        const t = setTimeout(() => {
          waits.delete(t);
          done();
        }, ms);
        waits.set(t, done);
      }),
    skip,
    stop,
  };
}
