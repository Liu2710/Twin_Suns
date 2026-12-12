// The two suns. Owned by A.
// Contract: createSuns(scene) -> { update(state) }.
// State gives positions and masses; appearance (colour, radius, glow) is ours.

import * as THREE from "three";

const MAX_SUNS = 2;
const BASE_RADIUS = 0.07;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0.0, "rgba(255,255,255,1)");
  g.addColorStop(0.2, "rgba(255,240,210,0.65)");
  g.addColorStop(0.55, "rgba(255,180,110,0.18)");
  g.addColorStop(1.0, "rgba(255,140,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/** Mass -> surface colour. Heavy stars are whiter, light ones more orange. */
function colourForMass(m) {
  const t = Math.min(1, Math.max(0, (m - 0.25) / 0.95));
  return new THREE.Color(1.0, 0.68 + 0.3 * t, 0.38 + 0.52 * t);
}

export function createSuns(scene, lights = []) {
  const tex = glowTexture();
  const suns = [];

  for (let i = 0; i < MAX_SUNS; i++) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(BASE_RADIUS, 48, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    scene.add(mesh);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex, color: 0xffffff, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9,
      })
    );
    scene.add(glow);

    suns.push({ mesh, glow });
  }

  return {
    update(state) {
      const stars = state.bodies.filter((b) => b.mass > 0);
      for (let i = 0; i < MAX_SUNS; i++) {
        const s = stars[i];
        const on = !!s;
        suns[i].mesh.visible = on;
        suns[i].glow.visible = on;
        if (!on) continue;

        const colour = colourForMass(s.mass);
        const scale = 0.6 + 0.7 * Math.min(1, s.mass / 1.2);

        suns[i].mesh.position.set(...s.pos);
        suns[i].mesh.scale.setScalar(scale);
        suns[i].mesh.material.color.copy(colour);

        suns[i].glow.position.set(...s.pos);
        suns[i].glow.scale.setScalar(BASE_RADIUS * scale * 9);
        suns[i].glow.material.color.copy(colour);

        // the same star also lights the planet
        if (lights[i]) {
          lights[i].position.set(...s.pos);
          lights[i].intensity = 3 * Math.min(1, s.mass / 1.2) + 1;
          lights[i].color.copy(colour);
        }
      }
    },
  };
}
