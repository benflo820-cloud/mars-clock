// Mars time helpers.
// References: NASA/JPL MSD/MTC convention (common public implementation).
//
// Notes:
// - We compute Julian Date from Unix time (UTC) then derive Mars Sol Date (MSD).
// - From MSD, Coordinated Mars Time (MTC) is the fractional sol scaled to 24h.
// - Local "timezone" here is an offset in hours relative to MTC (simple UI concept).

export const MARS_SOL_SECONDS = 88775.244; // 24h 39m 35.244s (mean solar day on Mars)

// Julian Date from Unix epoch milliseconds.
function julianDateUtc(date: Date) {
  // JD at Unix epoch (1970-01-01T00:00:00Z) is 2440587.5
  return date.getTime() / 86400000 + 2440587.5;
}

export function msdForDate(date: Date) {
  // Widely used approximation:
  // MSD = (JD_UTC - 2405522.0028779) / 1.0274912517
  const jd = julianDateUtc(date);
  return (jd - 2405522.0028779) / 1.0274912517;
}

export function marsClockForDate(date: Date, timezoneOffsetHours: number) {
  const msd = msdForDate(date);
  const fracSol = ((msd % 1) + 1) % 1; // [0,1)

  // MTC is scaled to 24h (not the physical sol length). We'll show the max as 24:36:22
  // per your spec, but the "clock face" is still 24h-based, which is the standard MTC display.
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

  // For Earth–Mars delta we want seconds into a physical sol:
  const secondsIntoSol = fracSol * MARS_SOL_SECONDS;

  return { hms, secondsIntoSol };
}

export function earthUtcString(date: Date) {
  // Example: 2026-02-10 08:25:13 UTC
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mi = String(date.getUTCMinutes()).padStart(2, "0");
  const ss = String(date.getUTCSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss} UTC`;
}

export function formatHms(totalSeconds: number) {
  const s = Math.floor(totalSeconds % 60);
  const m = Math.floor((totalSeconds / 60) % 60);
  const h = Math.floor(totalSeconds / 3600);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(
    s,
  ).padStart(2, "0")}`;
}

// Mars Solar Longitude (Ls in degrees, 0–360), Allison & McEwen (2000).
export function marsLs(msd: number): number {
  const M_deg = ((19.387 + 0.52402075 * msd) % 360 + 360) % 360;
  const M = (M_deg * Math.PI) / 180;
  const C =
    (10.691 + 3.0e-7 * msd) * Math.sin(M) +
    0.623 * Math.sin(2 * M) +
    0.05 * Math.sin(3 * M) +
    0.005 * Math.sin(4 * M) +
    0.0005 * Math.sin(5 * M);
  return ((M_deg + C + 270.3863) % 360 + 360) % 360;
}

// Sunrise and sunset in local mean solar time (hours, 0–24) for a given
// latitude (degrees, default 0 = equatorial), using the Mars equation of time.
export function marsSunriseSunsetHours(
  msd: number,
  latDeg = 0,
): { sunriseH: number; sunsetH: number } {
  const Ls_deg = marsLs(msd);
  const Ls_rad = (Ls_deg * Math.PI) / 180;

  // Equation of center (degrees)
  const M_deg = ((19.387 + 0.52402075 * msd) % 360 + 360) % 360;
  const M = (M_deg * Math.PI) / 180;
  const C =
    (10.691 + 3.0e-7 * msd) * Math.sin(M) +
    0.623 * Math.sin(2 * M) +
    0.05 * Math.sin(3 * M) +
    0.005 * Math.sin(4 * M) +
    0.0005 * Math.sin(5 * M);

  // Equation of time (degrees → hours)
  const eot_hours =
    (2.861 * Math.sin(2 * Ls_rad) -
      0.071 * Math.sin(4 * Ls_rad) +
      0.002 * Math.sin(6 * Ls_rad) -
      C) /
    15;

  // Solar declination
  const obliq = (25.19 * Math.PI) / 180;
  const decl = Math.asin(Math.sin(obliq) * Math.sin(Ls_rad));

  // Hour angle at sunrise/sunset
  const latRad = (latDeg * Math.PI) / 180;
  const cosH = -Math.tan(latRad) * Math.tan(decl);
  if (cosH >= 1) return { sunriseH: 12, sunsetH: 12 }; // polar night
  if (cosH <= -1) return { sunriseH: 0, sunsetH: 24 }; // midnight sun

  const H_hours = (Math.acos(cosH) * 180) / Math.PI / 15;

  // Convert sunrise/sunset from LTST → LMST (clock time = LTST − EOT)
  const sunriseH = ((12 - H_hours - eot_hours) % 24 + 24) % 24;
  const sunsetH = ((12 + H_hours - eot_hours) % 24 + 24) % 24;
  return { sunriseH, sunsetH };
}

