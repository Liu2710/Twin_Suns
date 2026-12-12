// Rendering entry point. Owned by A.
// Everything that is "the world" (renderer, camera, lights, sky) lives here;
// nothing else in the project creates a renderer or a camera.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

function starfield() {
  const n = 1600;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    pos[i * 3] = 1500 * s * Math.cos(th);
    pos[i * 3 + 1] = 1500 * u;
    pos[i * 3 + 2] = 1500 * s * Math.sin(th);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false }));
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060b);
  scene.add(starfield());

  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.02, 3000);
  camera.position.set(0, 4.5, 11);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxDistance = 400;
  controls.minDistance = 0.2;

  // Two point lights, one per sun. decay = 0 so the intensity is not tied to
  // distance: the planet is 0.5-2 AU away and we want a readable image, not a
  // physically correct exposure.
  const sunLights = [0, 1].map(() => {
    const l = new THREE.PointLight(0xfff1d8, 3, 0, 0);
    scene.add(l);
    return l;
  });
  scene.add(new THREE.AmbientLight(0x223047, 0.55));

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /** Frame a set of bodies (called when the seed changes). */
  function frame(bodies) {
    // frame the stars; the planet is often parked at 10-20 AU and pulling it
    // into frame would turn the suns into dots. A owns the camera modes.
    const suns = bodies.filter((b) => b.mass > 0);
    let r = 1;
    for (const s of suns) r = Math.max(r, Math.hypot(s.pos[0], s.pos[1], s.pos[2]));
    const planet = bodies.find((b) => b.mass === 0);
    if (planet && Math.hypot(planet.pos[0], planet.pos[1], planet.pos[2]) < r * 2.2) {
      r = Math.max(r, Math.hypot(planet.pos[0], planet.pos[1], planet.pos[2]));
    }
    const d = Math.max(r * 1.5, 3);
    camera.position.set(d * 0.35, d * 0.45, d);
    controls.target.set(0, 0, 0);
    controls.update();
  }

  return {
    scene,
    camera,
    renderer,
    controls,
    sunLights,
    frame,
    render() {
      controls.update();
      renderer.render(scene, camera);
    },
  };
}
