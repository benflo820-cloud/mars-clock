import * as THREE from "https://unpkg.com/three@0.176.0/build/three.module.js";
import { OrbitControls } from "https://unpkg.com/three@0.176.0/examples/jsm/controls/OrbitControls.js";
import {
  earthUtcString,
  formatSignedDelta,
  marsClockForDate,
} from "./marsTime.js";

// -------- 3D Mars scene --------
const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById("marsCanvas"));
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio ?? 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(0, 0, 2.6);

scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const dir = new THREE.DirectionalLight(0xffffff, 1.1);
dir.position.set(4, 2, 2);
scene.add(dir);
const pt = new THREE.PointLight(0xffa07a, 0.35);
pt.position.set(-3, -2, 1);
scene.add(pt);

// Stars
const stars = makeStars(1800, 40);
scene.add(stars);

// Mars sphere (procedural texture, no external assets)
const marsGroup = new THREE.Group();
scene.add(marsGroup);

const geo = new THREE.SphereGeometry(1, 96, 96);
const { map, bump } = makeMarsTextures();
const marsMat = new THREE.MeshStandardMaterial({
  map,
  bumpMap: bump,
  bumpScale: 0.015,
  roughness: 0.92,
  metalness: 0.02,
});
const marsMesh = new THREE.Mesh(geo, marsMat);
marsGroup.add(marsMesh);

// Subtle atmospheric rim
const rimMat = new THREE.MeshPhysicalMaterial({
  transparent: true,
  opacity: 0.12,
  roughness: 0.1,
  metalness: 0,
  transmission: 0.2,
  thickness: 0.5,
  color: 0xff7a48,
});
const rim = new THREE.Mesh(geo, rimMat);
rim.scale.setScalar(1.02);
marsGroup.add(rim);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = false;
controls.enableZoom = false;
controls.rotateSpeed = 0.55;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.4;
controls.target.set(0, 0, 0);
controls.update();

function resize() {
  const parent = canvas.parentElement;
  if (!parent) return;
  const w = parent.clientWidth;
  const h = parent.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize, { passive: true });
resize();

const clock = new THREE.Clock();
function animate() {
  const dt = clock.getDelta();
  // A tiny idle rotation even if user stops dragging
  marsGroup.rotation.y += dt * 0.08;
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();

// -------- Mars clock UI --------
const tzSelect = /** @type {HTMLSelectElement} */ (document.getElementById("tzSelect"));
const marsTimeEl = document.getElementById("marsTime");
const solsToDateEl = document.getElementById("solsToDate");
const deltaEl = document.getElementById("delta");
const earthUtcEl = document.getElementById("earthUtc");
const mtcEl = document.getElementById("mtc");
const msdEl = document.getElementById("msd");

function tick() {
  const now = new Date();
  const tzOffsetHours = Number(tzSelect.value || "0");

  const mtc = marsClockForDate(now, 0);
  const marsTz = marsClockForDate(now, tzOffsetHours);

  // Sols-to-date from MSD
  const solsToDate = Math.floor(marsTz.msd);

  // Earth–Mars delta: seconds into Mars sol minus seconds into Earth UTC day
  const earthSecondsIntoUtcDay =
    now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
  const deltaSeconds = marsTz.secondsIntoSol - earthSecondsIntoUtcDay;

  marsTimeEl.textContent = marsTz.hms;
  solsToDateEl.textContent = String(solsToDate);
  deltaEl.textContent = formatSignedDelta(deltaSeconds);
  earthUtcEl.textContent = earthUtcString(now);
  mtcEl.textContent = mtc.hms;
  msdEl.textContent = marsTz.msd.toFixed(5);
}

tzSelect.addEventListener("change", tick);
setInterval(tick, 250);
tick();

// -------- helpers --------
function makeStars(count, radius) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // random points in a shell
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const r = radius * (0.75 + Math.random() * 0.25);
    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.sin(phi) * Math.sin(theta);
    const z = r * Math.cos(phi);
    positions[i * 3 + 0] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const m = new THREE.PointsMaterial({
    size: 0.045,
    sizeAttenuation: true,
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
  });
  return new THREE.Points(g, m);
}

function makeMarsTextures() {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas context not available");

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#3b1d12");
  grad.addColorStop(0.45, "#a0472a");
  grad.addColorStop(0.75, "#c8613a");
  grad.addColorStop(1, "#5a2c1a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 10;
    const a = 0.02 + Math.random() * 0.06;
    const hue = 14 + Math.random() * 22;
    const sat = 45 + Math.random() * 30;
    const lum = 26 + Math.random() * 32;
    ctx.fillStyle = `hsla(${hue}, ${sat}%, ${lum}%, ${a})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.6, r, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "rgba(230, 210, 190, 0.16)";
  ctx.beginPath();
  ctx.ellipse(size * 0.5, size * 0.08, size * 0.28, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(size * 0.5, size * 0.92, size * 0.24, size * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;

  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;

  return { map, bump };
}

