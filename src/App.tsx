import { useMemo, useState } from "react";
import MarsScene from "./components/MarsScene";
import MarsClockPanel from "./components/MarsClockPanel";

export const TZ_PRESETS: Array<{
  id: string;
  label: string;
  offsetHours: number;
  location: string;
  lat: number;
  lon: number;
}> = [
  { id: "mtc",          label: "Coordinated Mars Time", offsetHours:  0,  location: "Prime Meridian",   lat:  0.00, lon:   0.00 },
  { id: "perseverance", label: "Perseverance Rover",    offsetHours:  5,  location: "Jezero Crater",    lat: 18.38, lon:  77.58 },
  { id: "curiosity",    label: "Curiosity Rover",       offsetHours:  9,  location: "Gale Crater",      lat: -5.40, lon: 137.44 },
  { id: "spirit",       label: "Spirit Rover",          offsetHours:  12, location: "Gusev Crater",     lat:-14.64, lon: 175.47 },
  { id: "viking1",      label: "Viking 1 Lander",       offsetHours: -3,  location: "Chryse Planitia",  lat: 22.48, lon: -47.97 },
  { id: "phoenix",      label: "Phoenix Lander",        offsetHours:  16, location: "Vastitas Borealis",lat: 68.22, lon:-125.75 },
];

export default function App() {
  const [tzId, setTzId] = useState("perseverance");
  const tz = useMemo(
    () => TZ_PRESETS.find((p) => p.id === tzId) ?? TZ_PRESETS[0],
    [tzId],
  );

  return (
    <div className="app">
      <div className="stage">
        <div className="right">
          <MarsClockPanel
            timezoneOffsetHours={tz.offsetHours}
            tzLabel={tz.label}
            tzId={tzId}
            setTzId={setTzId}
            tzPresets={TZ_PRESETS}
          />
        </div>
      </div>

      <div className="marsBackground">
        <MarsScene tzId={tzId} tzPresets={TZ_PRESETS} />
      </div>
    </div>
  );
}
