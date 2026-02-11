import { Canvas } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { Suspense } from "react";
import * as THREE from "three";
import MarsGlobe from "./MarsGlobe";

type TzPreset = { id: string; label: string; offsetHours: number; location: string; lat: number; lon: number };

type Props = { tzId: string; tzPresets: TzPreset[] };

export default function MarsScene({ tzId, tzPresets }: Props) {
  return (
    <Canvas
      className="marsCanvas"
      camera={{ position: [0, 0, 2.6], fov: 45 }}
      gl={{
        antialias: true,
        // Transparent canvas lets the CSS gradient show through as the space backdrop
        alpha: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.0,
      }}
      shadows
    >
      {/* Minimal fill — ACES tone mapping + rim light handle the depth */}
      <ambientLight intensity={0.05} />

      <Suspense fallback={null}>
        <Stars
          radius={40}
          depth={18}
          count={1800}
          factor={2}
          fade
          speed={0.7}
        />
        <MarsGlobe tzId={tzId} tzPresets={tzPresets} />
      </Suspense>
    </Canvas>
  );
}
