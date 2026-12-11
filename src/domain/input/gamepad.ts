export interface GamepadSample {
  readonly axes?: ArrayLike<number>;
  readonly buttons?: ArrayLike<{ readonly value: number }>;
}

export interface GamepadControls {
  readonly steer: number;
  readonly gas: number;
  readonly brake: number;
  readonly shift: boolean;
  readonly reset: boolean;
  readonly submit: boolean;
  readonly lower: boolean;
  readonly view: boolean;
  readonly hand: boolean;
  readonly clutch: number;
}

const DEAD_ZONE = 0.12;
const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(high, value));
const normalizedNumber = (value: number | undefined): number =>
  Number.isFinite(value) ? (value ?? 0) : 0;

/** W3C standard mapping only. The browser adapter filters other mappings. */
export function readPad(pad?: GamepadSample | null): GamepadControls {
  const button = (index: number): number =>
    clamp(normalizedNumber(pad?.buttons?.[index]?.value), 0, 1);
  const axis = (index: number): number => clamp(normalizedNumber(pad?.axes?.[index]), -1, 1);
  const rawSteer = axis(0);
  const steer =
    Math.abs(rawSteer) < DEAD_ZONE
      ? 0
      : (Math.sign(rawSteer) * (Math.abs(rawSteer) - DEAD_ZONE)) / (1 - DEAD_ZONE);

  return {
    steer,
    gas: button(7),
    brake: button(6),
    shift: button(2) > 0.5,
    reset: button(3) > 0.5,
    submit: button(0) > 0.5,
    lower: button(1) > 0.5,
    view: button(5) > 0.5,
    hand: button(13) > 0.5,
    clutch: Math.max(button(4), clamp((axis(3) - DEAD_ZONE) / (1 - DEAD_ZONE), 0, 1)),
  };
}
