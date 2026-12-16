/*
 * the board's one audio context (round 8y), shared by the record's scratch
 * (scratch.ts) and the ticket's tear (tearsound.ts): made the first time
 * either is used (inside a press, so phones allow it), and kept. each says
 * when it's using it (hold) and when it's done (release); it's asleep
 * (suspended) only when neither is, so one going quiet never silences the
 * other.
 */

let ctx: AudioContext | null = null;
const users = new Set<string>();

const debug =
  process.env.NODE_ENV !== "production"
    ? { contexts: 0, suspends: 0, users: [] as string[] }
    : null;
if (debug && typeof window !== "undefined")
  (window as unknown as { __audioDebug: typeof debug }).__audioDebug = debug;

/** the context, made once (null where there's no web audio) */
export function audioContext(): AudioContext | null {
  if (ctx || typeof window === "undefined") return ctx;
  const C =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!C) return null;
  try {
    ctx = new C();
  } catch {
    return null;
  }
  if (debug) debug.contexts += 1;
  return ctx;
}

/** `who` is using it: awake */
export function holdAudio(who: string) {
  users.add(who);
  if (debug) debug.users = [...users];
  if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});
}

/** `who` is done with it: asleep, unless someone else is still using it */
export function releaseAudio(who: string) {
  users.delete(who);
  if (debug) debug.users = [...users];
  if (!ctx || users.size || ctx.state !== "running") return;
  ctx.suspend().catch(() => {});
  if (debug) debug.suspends += 1;
}
