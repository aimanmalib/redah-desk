export const HOUR = 3_600_000;
const MYT_OFFSET = 8 * HOUR;

export function readingTime(utcMinute: string) {
  const time = Date.parse(`${utcMinute}Z`);
  return Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 16) === utcMinute
    ? time
    : NaN;
}

export function malaysiaTime(minute: string) {
  return readingTime(minute) - MYT_OFFSET;
}

export function formatMinute(time: number) {
  return new Date(time + MYT_OFFSET).toISOString().slice(0, 16);
}
