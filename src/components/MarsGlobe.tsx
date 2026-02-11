import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { msdForDate } from "../lib/marsTime";

type TzPreset = { id: string; lat: number; lon: number };

/** Convert Mars lat/lon (degrees) to a THREE.js position on a sphere of radius r.
 *  THREE SphereGeometry with default UV maps the texture center (Mars lon 0°)
 *  to the +X axis at rotation y=0. */
function marsLatLonTo3D(latDeg: number, lonDeg: number, r: number): [number, number, number] {
  const latRad = (latDeg * Math.PI) / 180;
  const phi = ((lonDeg + 180) * Math.PI) / 180;
  return [
    -r * Math.cos(latRad) * Math.cos(phi),
     r * Math.sin(latRad),
     r * Math.cos(latRad) * Math.sin(phi),
  ];
}

/** Glowing spike rising from the Mars surface, fading outward to black. */
function SiteMarker({ lat, lon, isActive }: { lat: number; lon: number; isActive: boolean }) {
  const dotPos = useMemo(() => marsLatLonTo3D(lat, lon, 0.80), [lat, lon]);

  const beamGeo = useMemo(() => {
    const bLength = isActive ? 0.20 : 0.09;
    const STEPS = 14;
    const positions: number[] = [];
    const colors: number[] = [];
    const br = isActive ? 1.0 : 0.533;
    const bg = isActive ? 0.416 : 0.467;
    const bb = isActive ? 0.227 : 0.4;
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS;
      const [x, y, z] = marsLatLonTo3D(lat, lon, 0.785 + bLength * t);
      positions.push(x, y, z);
      const s = Math.pow(1 - t, 1.4);
      colors.push(br * s, bg * s, bb * s);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute("color",    new THREE.BufferAttribute(new Float32Array(colors),    3));
    return geo;
  }, [isActive, lat, lon]);

  const beamMat = useMemo(() => new THREE.LineBasicMaterial({ vertexColors: true }), []);
  const lineObj = useMemo(() => new THREE.Line(beamGeo, beamMat), [beamGeo, beamMat]);

  return (
    <>
      {/* Base dot — meshBasicMaterial so it's always full-brightness, unaffected by scene lighting */}
      <mesh position={dotPos}>
        <sphereGeometry args={[isActive ? 0.022 : 0.013, 10, 10]} />
        <meshBasicMaterial color={isActive ? "#ff7a50" : "#aa9988"} />
      </mesh>
      {/* Spike beam */}
      <primitive object={lineObj} />
    </>
  );
}

type Props = { tzId: string; tzPresets: TzPreset[] };

export default function MarsGlobe({ tzId, tzPresets }: Props) {
  const geo = useMemo(() => new THREE.SphereGeometry(0.78, 96, 96), []);

  // High-quality Mars texture based on NASA data (Solar System Scope, CC BY 4.0).
  const MARS_TEXTURE_URL =
    "https://upload.wikimedia.org/wikipedia/commons/4/46/Solarsystemscope_texture_2k_mars.jpg";

  const [colorMap, bumpMap] = useLoader(THREE.TextureLoader, [
    MARS_TEXTURE_URL,
    MARS_TEXTURE_URL,
  ]);

  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 8;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;

  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  // Outer group — sits at the planet center.  Scroll rotates this,
  // and the directional light lives inside it so the lit face always stays
  // the same relative to what the viewer is looking at (orbit feeling).
  const orbitGroupRef = useRef<THREE.Group>(null);

  // Inner group — auto-spins for the Mars day/night cycle.
  // Because it is nested inside orbitGroupRef, its Y rotation is independent
  // of the drag, so the day-side still cycles correctly over time.
  const spinGroupRef = useRef<THREE.Group>(null);

  // Directional light ref — we wire up its target imperatively so it always
  // points at the planet centre even after the orbit group rotates.
  const lightRef = useRef<THREE.DirectionalLight>(null);

  const orbitAngle = useRef(0);
  const isHovered = useRef(false);
  // Set to a target Y-rotation when the user switches timezone; cleared once reached.
  const targetOrbitAngle = useRef<number | null>(null);

  // Wire the directional light's target to a child of the orbit group so
  // that as the group rotates, the light always points at the planet centre
  // (local origin of orbitGroup = world position of the planet).
  useEffect(() => {
    if (!orbitGroupRef.current || !lightRef.current) return;
    const target = new THREE.Object3D();
    // target stays at local [0,0,0] — the planet centre — regardless of rotation
    orbitGroupRef.current.add(target);
    lightRef.current.target = target;
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps
      orbitGroupRef.current?.remove(target);
    };
  }, []);

  // When tzId changes, rotate the orbit group to bring that location into view.
  useEffect(() => {
    const preset = tzPresets.find((p) => p.id === tzId);
    if (!preset) return;
    const phi = ((preset.lon + 180) * Math.PI) / 180;
    // Account for the current real-time spin angle when computing orbit target.
    const msd = msdForDate(new Date());
    const fracSol = ((msd % 1) + 1) % 1;
    const spinAngle = (fracSol - 0.5) * 2 * Math.PI;
    const xs = -Math.cos(phi) * Math.cos(spinAngle) + Math.sin(phi) * Math.sin(spinAngle);
    const zs =  Math.cos(phi) * Math.sin(spinAngle) + Math.sin(phi) * Math.cos(spinAngle);
    targetOrbitAngle.current = Math.atan2(-xs, zs);
  }, [tzId, tzPresets]);

  // Scroll-to-rotate: only active while the cursor is over the planet.
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (!isHovered.current) return;
      e.preventDefault();
      orbitAngle.current -= e.deltaX * 0.003;
      targetOrbitAngle.current = null; // manual drag cancels auto-target
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  useFrame((_, delta) => {
    // Smooth rotation toward target location when tzId changes.
    if (targetOrbitAngle.current !== null) {
      let diff = targetOrbitAngle.current - orbitAngle.current;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      if (Math.abs(diff) < 0.001) {
        orbitAngle.current = targetOrbitAngle.current;
        targetOrbitAngle.current = null;
      } else {
        orbitAngle.current += diff * Math.min(delta * 3.0, 1.0);
      }
    }
    // Scroll: rotate the orbit group (light + planet together).
    if (orbitGroupRef.current) {
      orbitGroupRef.current.rotation.y = orbitAngle.current;
    }
    // Real-time spin: set rotation from actual Mars fracSol so the shadow
    // terminator matches the sunrise/sunset times shown in the UI.
    if (spinGroupRef.current) {
      const msd = msdForDate(new Date());
      const fracSol = ((msd % 1) + 1) % 1;
      spinGroupRef.current.rotation.y = (fracSol - 0.5) * 2 * Math.PI;
    }
  });

  return (
    // Orbit group — centred on the planet; scroll rotates this whole thing.
    <group ref={orbitGroupRef} position={[-0.6, 0, 0]}>
      {/* Key light lives here so it orbits with drags, keeping the same
          face illuminated no matter what angle you're viewing from. */}
      <directionalLight
        ref={lightRef}
        position={[5, 1.5, 0]}
        intensity={2.8}
        color="#ffe8c4"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />

      {/* Rim / atmosphere light — opposite the sun, grazes the dark limb
          with deep-orange to simulate atmospheric backscatter. */}
      <directionalLight
        position={[-5, 0.5, -2.5]}
        intensity={0.55}
        color="#4488cc"
      />

      {/* Spin group — auto-rotates for the Mars day/night cycle. */}
      <group ref={spinGroupRef} scale={0.55}>
        <mesh
          geometry={geo}
          castShadow
          receiveShadow
          onPointerOver={() => {
            isHovered.current = true;
            document.body.style.cursor = "grab";
          }}
          onPointerOut={() => {
            isHovered.current = false;
            document.body.style.cursor = "";
          }}
        >
          <meshStandardMaterial
            map={colorMap}
            bumpMap={bumpMap}
            bumpScale={0.02}
            roughness={0.78}
            metalness={0.02}
          />
        </mesh>

        {/* Landing site markers — one per timezone preset */}
        {tzPresets.map((p) => (
          <SiteMarker key={p.id} lat={p.lat} lon={p.lon} isActive={p.id === tzId} />
        ))}
      </group>
    </group>
  );
}
