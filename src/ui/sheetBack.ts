import { Platform } from 'react-native';

/**
 * In the browser, Back (and Android's back swipe) closes an open sheet instead of leaving the page. While a sheet is up
 * there is one extra step in the browser's history, with the page's own state and address, for Back to use up.
 *
 * The router keeps its own list of the pages in that history and must never notice the extra step, or its Back and the
 * browser's would come apart. So: Back on the step is kept from the router, and whatever the router itself does to the
 * history while the step is there is done as if it wasn't. On native, <Modal onRequestClose> does all of this.
 */
const open: (() => void)[] = [];
/** The extra step is the current one. */
let step = false;
/** Stepping off it ourselves: that takes a moment, and what the router wants meanwhile waits its turn. */
let leaving = false;
let queue: (() => void)[] = [];
let late: ReturnType<typeof setTimeout> | undefined;

/** The page the step belongs to: the router's name for it, and its address. */
let id: unknown;
let at = '';
const pageId = () => (window.history.state as { id?: unknown } | null)?.id;

type H = Pick<History, 'pushState' | 'replaceState' | 'go'>;
let real: H | null = null;

function leave() {
  step = false;
  leaving = true;
  real!.go(-1);
  late = setTimeout(left, 500); // no answer from the browser: carry on without
}
function left() {
  clearTimeout(late);
  leaving = false;
  sameAddress();
  const waiting = queue;
  queue = [];
  waiting.forEach((f) => f());
}
/** Back on the page itself: the router may have changed its address while the step was up. */
function sameAddress() {
  if (at !== window.location.href) real!.replaceState(window.history.state, '', at);
}
/** Now, or once we are off the step. */
const inTurn = (f: () => void) => (leaving ? void queue.push(f) : f());

function setUp() {
  const h = window.history;
  real = { pushState: h.pushState.bind(h), replaceState: h.replaceState.bind(h), go: h.go.bind(h) };
  const { pushState, replaceState, go } = real;
  h.pushState = (...a) =>
    inTurn(() => {
      if (!step) return pushState(...a);
      step = false; // the new page takes the step's place
      replaceState(...a);
    });
  h.replaceState = (...a) =>
    inTurn(() => {
      replaceState(...a);
      if (step) at = window.location.href;
    });
  h.go = (n = 0) =>
    inTurn(() => {
      const extra = step && n < 0 ? 1 : 0;
      if (extra) step = false;
      go(n - extra);
    });
  h.back = () => h.go(-1);
  // capture: before the router's own listener
  window.addEventListener(
    'popstate',
    (e) => {
      if (leaving) {
        e.stopImmediatePropagation?.();
        left();
      } else if (step) {
        step = false;
        // several steps at once (a long press on Back) end on another page: that is for the router
        if (pageId() === id) {
          e.stopImmediatePropagation?.();
          sameAddress();
        }
        open.at(-1)?.();
      }
    },
    true,
  );
}

function addStep() {
  if (step || !open.length) return;
  step = true;
  id = pageId();
  at = window.location.href;
  real!.pushState(window.history.state, '', window.location.href);
}

/** Call when a sheet opens; returns what to call once it has closed, however that happened. */
export function closeOnBack(close: () => void): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return () => {};
  if (!real) setUp();
  open.push(close);
  inTurn(addStep);
  return () => {
    open.splice(open.lastIndexOf(close), 1);
    if (open.length) inTurn(addStep); // another sheet is still up
    else if (step) leave();
  };
}
