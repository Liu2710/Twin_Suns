// Rim glow around the planet. Owned by A.
// Contract: createAtmosphere(scene, planet) -> { update(state) }.
// A back-facing additive shell: cheap, and it is the same trick as the corona.

import * as THREE from "three";

export function createAtmosphere(scene, planet) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(planet.radius * 1.04, 64, 48),
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(0.3, 0.55, 1.0) },
        uStrength: { value: 0.55 },
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - world.xyz);
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uStrength;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          float rim = pow(1.0 - abs(dot(vN, vV)), 2.5);
          gl_FragColor = vec4(uColor * rim * uStrength, rim * uStrength);
        }
      `,
    })
  );
  scene.add(mesh);

  return {
    object: mesh,
    update(state) {
      mesh.position.set(...state.planet.pos);
      mesh.visible = state.era !== "NIGHT";
    },
  };
}
