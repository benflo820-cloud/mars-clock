import { useEffect, useMemo, useState } from "react";
import { Sunrise, Sunset } from "lucide-react";
import {
  MARS_SOL_SECONDS,
  marsClockForDate,
  msdForDate,
  marsSunriseSunsetHours,
} from "../lib/marsTime";


type TzPreset = { id: string; label: string; offsetHours: number; location: string; lat: number; lon: number };

type Props = {
  timezoneOffsetHours: number;
  tzLabel: string;
  tzId: string;
  setTzId: (id: string) => void;
  tzPresets: TzPreset[];
};

export default function MarsClockPanel({
  timezoneOffsetHours,
  tzLabel,
  tzId,
  setTzId,
  tzPresets,
}: Props) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 250);
    return () => window.clearInterval(t);
  }, []);

  const data = useMemo(() => {
    const mars = marsClockForDate(now, timezoneOffsetHours);
    const msd = msdForDate(now);
    const siteLat = tzPresets.find((p) => p.id === tzId)?.lat ?? 0;
    const { sunriseH, sunsetH } = marsSunriseSunsetHours(msd, siteLat);

    // Earth–Mars delta (normalised to ±12 h)
    const earthSec =
      now.getUTCHours() * 3600 +
      now.getUTCMinutes() * 60 +
      now.getUTCSeconds();
    const marsDisplaySec = (mars.secondsIntoSol / MARS_SOL_SECONDS) * 86400;
    let deltaSeconds = earthSec - marsDisplaySec;
    if (deltaSeconds > 43200) deltaSeconds -= 86400;
    if (deltaSeconds < -43200) deltaSeconds += 86400;

    // Time until next sunrise / sunset
    const parts = mars.hms.split(":");
    const localHours =
      Number(parts[0]) + Number(parts[1]) / 60 + Number(parts[2]) / 3600;

    // Sol progress [0, 1) — based on local clock so the bar sweeps left→right
    // through the local sol and wraps at local midnight, not MTC midnight.
    const solProgress = localHours / 24;
    const isDaytime = localHours >= sunriseH && localHours < sunsetH;
    let nextEventSeconds: number;
    if (isDaytime) {
      nextEventSeconds = (sunsetH - localHours) * 3600;
    } else if (localHours < sunriseH) {
      nextEventSeconds = (sunriseH - localHours) * 3600;
    } else {
      nextEventSeconds = (24 - localHours + sunriseH) * 3600;
    }

    // Formatted values
    const hhMM = `${parts[0]}:${parts[1]}`;
    const secStr = parts[2];

    const utcHH = String(now.getUTCHours()).padStart(2, "0");
    const utcMM = String(now.getUTCMinutes()).padStart(2, "0");

    const mtcParts = marsClockForDate(now, 0).hms.split(":");
    const mtcHM = `${mtcParts[0]}:${mtcParts[1]}`;

    return {
      hhMM,
      secStr,
      solProgress,
      deltaSeconds,
      nextEventSeconds,
      isDaytime,
      earthUtcHM: `${utcHH}:${utcMM}`,
      mtcHM,
      sunriseH,
      sunsetH,
      sunriseHM: formatHoursHM(sunriseH),
      sunsetHM: formatHoursHM(sunsetH),
    };
  }, [now, timezoneOffsetHours]);

  // Map a [0,1] fraction to the padded bar range (10%–90%) so labels never clip.
  const HPAD = 0.10;
  const barLeft = (frac: number) =>
    `${((HPAD + frac * (1 - 2 * HPAD)) * 100).toFixed(2)}%`;

  const tickPct = barLeft(data.solProgress);
  const sunriseLeft = barLeft(data.sunriseH / 24);
  const sunsetLeft = barLeft(data.sunsetH / 24);

  return (
    <div className="clockCard">
      {/* ── Timezone button ─────────────────────────────── */}
      <div className="clockHeader">
        <label className="tzButton" aria-label="Mars timezone selector">
          <div className="tzButtonText">
            <span className="tzButtonLabel">{tzLabel}</span>
            <span className="tzButtonSublabel">
              {tzPresets.find((p) => p.id === tzId)?.location ?? ""}
            </span>
          </div>
          <select
            className="tzSelect"
            value={tzId}
            onChange={(e) => setTzId(e.target.value)}
          >
            {tzPresets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <svg
            className="tzChevron"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
          >
            <path
              d="M6 4l4 4-4 4"
              stroke="white"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </label>

        {/* ── Big time ──────────────────────────────────── */}
        <div className="bigTimeRow">
          <span className="bigTime">{data.hhMM}</span>
          <span className="bigTimeSec">{data.secStr}</span>
        </div>
      </div>

      {/* ── Sol Cycle ───────────────────────────────────── */}
      <div className="solCycle">
        <div className="solCycleHeader">
          <span className="solCycleTitle">SOL CYCLE</span>
          <span className="solCycleBadge">
            {data.isDaytime ? <Sunset size={13} /> : <Sunrise size={13} />}
            {formatDuration(data.nextEventSeconds)}
          </span>
        </div>

        <div className="solBarTrack">
          {/* Dashed horizontal centre line dividing label areas */}
          <div className="solBarCenterLine" />

          {/* Current time — tick + label in top half */}
          <div className="solBarCurrentTick" style={{ left: tickPct }} />
          <span className="solBarCurrentLabel" style={{ left: tickPct }}>
            {data.hhMM}
          </span>

          {/* Sunrise — tick + label in bottom half */}
          <div
            className="solBarEventTick"
            style={{ left: sunriseLeft }}
          />
          <span
            className="solBarEventLabel"
            style={{ left: sunriseLeft }}
          >
            <Sunrise size={12} />
            {data.sunriseHM}
          </span>

          {/* Sunset — tick + label in bottom half */}
          <div
            className="solBarEventTick"
            style={{ left: sunsetLeft }}
          />
          <span
            className="solBarEventLabel"
            style={{ left: sunsetLeft }}
          >
            {data.sunsetHM}
            <Sunset size={12} />
          </span>
        </div>
      </div>

      {/* ── Info rows ───────────────────────────────────── */}
      <div className="infoRows">
        <InfoRow
          label="Earth-Mars Delta"
          value={formatDelta(data.deltaSeconds)}
        />
        <InfoRow label="Earth UTC" value={data.earthUtcHM} />
        <InfoRow label="Coordinated Mars Time" value={data.mtcHM} />
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="infoRow">
      <span className="infoLabel">{label}</span>
      <span className="infoValue">{value}</span>
    </div>
  );
}

function formatHoursHM(h: number): string {
  const hh = Math.floor(h);
  const mm = Math.floor((h % 1) * 60);
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function formatDelta(deltaSeconds: number) {
  const sign = deltaSeconds >= 0 ? "+" : "-";
  const abs = Math.abs(deltaSeconds);
  const h = Math.floor(abs / 3600);
  const m = String(Math.floor((abs % 3600) / 60)).padStart(2, "0");
  return `${sign}${h}:${m}`;
}

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  return `${h}h ${m}m`;
}

