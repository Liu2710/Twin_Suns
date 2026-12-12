// The planet. Owned by B.
// Contract: createPlanet(scene) -> { update(state), object }.
// Right now it is a plain lit sphere: this file exists so the shader work has a
// home. Replace the material with a ShaderMaterial and feed it `state`.

import * as THREE from "three";

const RADIUS = 0.12;

const ERA_COLOR = {
  STABLE: 0x3f7fd0,
  CHAOS: 0x8a7358,
  BURN: 0x8f3312,
  ALIGN: 0x77666a,
  NIGHT: 0xd6ebf7,
  GIANT: 0xb4551f,
};

export function createPlanet(scene) {
  const object = new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS, 64, 48),
    new THREE.MeshStandardMaterial({ color: 0x3f7fd0, roughness: 0.85, metalness: 0 })
  );
  scene.add(object);

  const target = new THREE.Color();

  return {
    object,
    radius: RADIUS,
    update(state, civ) {
      object.position.set(...state.planet.pos);
      object.rotation.y += 0.01;

      // the civilisation decides the palette, the environment decides the scars
      target.set(civ?.palette?.ground ?? ERA_COLOR[state.era] ?? 0x3f7fd0);
      target.lerp(new THREE.Color(0xff8a3d), state.damage.burn * 0.8);
      target.lerp(new THREE.Color(0xdff2ff), state.damage.ice * 0.8);
      object.material.color.lerp(target, 0.05);

      // city lights: the only visible proof that anything lives here
      const glow = civ?.cityLight ?? 0;
      object.material.emissive.setRGB(glow * 0.35, glow * 0.22, glow * 0.08);
    },
  };
}
