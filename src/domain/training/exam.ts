export const courses = Object.freeze([
  { id: "practice", name: "倒车入库" },
  { id: "side", name: "侧方停车" },
  { id: "hill", name: "坡道起步" },
  { id: "curve", name: "曲线行驶" },
  { id: "corner", name: "直角转弯" },
] as const);

type Course = (typeof courses)[number];
export type CourseId = Course["id"];
export interface StationResult {
  readonly id: CourseId;
  readonly name: Course["name"];
  readonly pass: boolean;
  readonly detail: string;
  readonly time: number;
}
export interface Attempt {
  index: number;
  readonly results: StationResult[];
  screen: "station" | "summary";
}

export const create = (): Attempt => ({ index: 0, results: [], screen: "station" });
export const current = (attempt: Attempt | null): Course | null =>
  attempt?.screen === "station" ? (courses[attempt.index] ?? null) : null;

export function record(
  attempt: Attempt,
  mode: CourseId,
  pass: boolean,
  detail: string,
  time: number,
): boolean {
  const station = current(attempt);
  if (!station || station.id !== mode || attempt.results.length !== attempt.index) return false;
  attempt.results.push(
    Object.freeze({
      id: mode,
      name: station.name,
      pass,
      detail,
      time: Number.isFinite(time) ? Math.max(0, time) : 0,
    }),
  );
  return true;
}

export function next(attempt: Attempt | null): boolean {
  if (!attempt || !current(attempt) || attempt.results.length !== attempt.index + 1) return false;
  if (attempt.index + 1 === courses.length) attempt.screen = "summary";
  else attempt.index++;
  return true;
}
