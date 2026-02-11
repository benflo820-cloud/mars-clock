// Mars time helpers (static version).
// MSD/MTC approximation commonly used in public implementations.

export const MARS_SOL_SECONDS = 88775.244; // 24h 39m 35.244s

function julianDateUtc(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

export function msdForDate(date) {
  const jd = julianDateUtc(date);
  return (jd - 2405522.0028779) / 1.0274912517;
}

export function marsClockForDate(date, timezoneOffsetHours) {
  const msd = msdForDate(date);
  const fracSol = ((msd % 1) + 1) % 1;

  const mtcTotalHours = fracSol * 24;
  const tzHours = mtcTotalHours + timezoneOffsetHours;
  const wrappedHours = ((tzHours % 24) + 24) % 24;

  const hh = Math.floor(wrappedHours);
  const mmFloat = (wrappedHours - hh) * 60;
  const mm = Math.floor(mmFloat);
  const ssFloat = (mmFloat - mm) * 60;
  const ss = Math.floor(ssFloat);

  const hms = `${String(hh).padStart(2, "0")}:${String(mm).padStart(
    2,
    "0",
  )}:${String(ss).padStart(2, "0")}`;

  const secondsIntoSol = fracSol * MARS_SOL_SECONDS;
  return { hms, secondsIntoSol, msd };
}

export function earthUtcString(date) {
  const yyyy = date.getUTCFullYear();
  const mo = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mi = String(date.getUTCMinutes()).padStart(2, "0");
  const ss = String(date.getUTCSeconds()).padStart(2, "0");
  return `${yyyy}-${mo}-${dd} ${hh}:${mi}:${ss} UTC`;
}

export function formatSignedDelta(deltaSeconds) {
  const sign = deltaSeconds >= 0 ? "+" : "-";
  const abs = Math.abs(deltaSeconds);
  const hh = Math.floor(abs / 3600);
  const mm = Math.floor((abs % 3600) / 60);
  const ss = Math.floor(abs % 60);
  return `${sign}${String(hh).padStart(2, "0")}:${String(mm).padStart(
    2,
    "0",
  )}:${String(ss).padStart(2, "0")}`;
}

