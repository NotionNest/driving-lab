export interface VehiclePose {
  x: number;
  y: number;
  a: number;
  v: number;
  steer: number;
  gear: string;
  contact: boolean;
  time: number;
  side?: { readonly stage: number };
}
export interface ReplayFrame extends Readonly<Omit<VehiclePose, "side">> {
  readonly at: number;
  readonly sideStage: number | null;
}
export interface ReplayMarker {
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly kind: "incident" | "result";
}
export interface ReplayClip {
  readonly frames: readonly ReplayFrame[];
  readonly marker: ReplayMarker;
}

export const REPLAY_WINDOW = 10;
const STEP = 1 / 15;
const EPSILON = 1e-8;

export function createReplayRecorder() {
  let frames: ReplayFrame[] = [];
  let at = 0;
  let next = STEP;
  let first: ReplayClip | null = null;

  function snapshot(pose: VehiclePose): ReplayFrame {
    return Object.freeze({
      at,
      x: pose.x,
      y: pose.y,
      a: pose.a,
      v: pose.v,
      steer: pose.steer,
      gear: pose.gear,
      contact: pose.contact,
      time: pose.time,
      sideStage: pose.side?.stage ?? null,
    });
  }

  function freeze(pose: VehiclePose, marker: ReplayMarker): ReplayClip {
    const last = snapshot(pose);
    // Final frame is exact, even between sample times or after a control action.
    const segment = frames.filter(
      (frame) => frame.at >= at - REPLAY_WINDOW && frame.at < at - EPSILON,
    );
    return Object.freeze({
      frames: Object.freeze([...segment, last]),
      marker: Object.freeze({ ...marker }),
    });
  }

  return {
    start(pose: VehiclePose) {
      at = 0;
      next = STEP;
      frames = [snapshot(pose)];
      first = null;
    },
    step(pose: VehiclePose, dt: number) {
      at += dt;
      if (at + EPSILON < next) return;
      frames.push(snapshot(pose));
      do next += STEP;
      while (next <= at + EPSILON);
      while (frames[0] && frames[0].at < at - REPLAY_WINDOW) frames.shift();
    },
    incident(pose: VehiclePose, label: string, point = pose) {
      first ??= freeze(pose, { label, x: point.x, y: point.y, kind: "incident" });
    },
    failure(pose: VehiclePose, label: string) {
      return first ?? freeze(pose, { label, x: pose.x, y: pose.y, kind: "result" });
    },
  };
}
