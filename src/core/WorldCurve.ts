import * as THREE from 'three';

/**
 * Shared global uniforms driving the spherical "Rolling Planet" (環繞地球) vertex bend.
 * Every terrain, building, tree, outline, water, and prop shader reads these uniforms
 * so the entire world curves in exact lockstep around the player.
 */
export const worldCurveUniforms = {
  uCurveOrigin: { value: new THREE.Vector3(0, 0, 0) },
  uCurveStrength: { value: 0.0105 },
};

export function updateWorldCurveOrigin(x: number, z: number): void {
  worldCurveUniforms.uCurveOrigin.value.set(x, 0, z);
}

/**
 * Injects spherical planet curvature into any built-in Three.js material
 * (MeshToonMaterial, MeshBasicMaterial, MeshStandardMaterial, etc.).
 */
export function applyWorldCurve<T extends THREE.Material>(material: T): T {
  const prevCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }

    shader.uniforms.uCurveOrigin = worldCurveUniforms.uCurveOrigin;
    shader.uniforms.uCurveStrength = worldCurveUniforms.uCurveStrength;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uCurveOrigin;
        uniform float uCurveStrength;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 curveWorldPos = modelMatrix * mvPosition;
        vec2 curveDelta = curveWorldPos.xz - uCurveOrigin.xz;
        curveWorldPos.y -= dot(curveDelta, curveDelta) * uCurveStrength;
        mvPosition = viewMatrix * curveWorldPos;
        gl_Position = projectionMatrix * mvPosition;`
      );
  };

  material.customProgramCacheKey = () => `curved_planet_${material.type}`;
  return material;
}
