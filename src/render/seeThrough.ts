import * as THREE from 'three';

export interface SeeThroughUniforms {
  uPlayerPos: { value: THREE.Vector3 };
  uCameraPos: { value: THREE.Vector3 };
  uFadeRadius: { value: number };
}

export function createSeeThroughUniforms(): SeeThroughUniforms {
  return {
    uPlayerPos: { value: new THREE.Vector3() },
    uCameraPos: { value: new THREE.Vector3(16, 17, 16) },
    uFadeRadius: { value: 3.8 },
  };
}

export function applySeeThroughShader(
  material: THREE.MeshStandardMaterial,
  uniforms: SeeThroughUniforms,
): THREE.MeshStandardMaterial {
  material.customProgramCacheKey = () => 'urace-see-through-v1';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPlayerPos = uniforms.uPlayerPos;
    shader.uniforms.uCameraPos = uniforms.uCameraPos;
    shader.uniforms.uFadeRadius = uniforms.uFadeRadius;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vSeeThroughWorldPos;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vec4 stWorldPos = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  stWorldPos = batchingMatrix * stWorldPos;
#endif
#ifdef USE_INSTANCING
  stWorldPos = instanceMatrix * stWorldPos;
#endif
stWorldPos = modelMatrix * stWorldPos;
vSeeThroughWorldPos = stWorldPos.xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uPlayerPos;
uniform vec3 uCameraPos;
uniform float uFadeRadius;
varying vec3 vSeeThroughWorldPos;

float bayer4x4(vec2 coord) {
  float x = floor(mod(coord.x, 4.0));
  float y = floor(mod(coord.y, 4.0));
  float idx = x + y * 4.0;
  if (idx < 0.5) return 0.0625;
  if (idx < 1.5) return 0.5625;
  if (idx < 2.5) return 0.1875;
  if (idx < 3.5) return 0.6875;
  if (idx < 4.5) return 0.8125;
  if (idx < 5.5) return 0.3125;
  if (idx < 6.5) return 0.9375;
  if (idx < 7.5) return 0.4375;
  if (idx < 8.5) return 0.2500;
  if (idx < 9.5) return 0.7500;
  if (idx < 10.5) return 0.1250;
  if (idx < 11.5) return 0.6250;
  if (idx < 12.5) return 1.0000;
  if (idx < 13.5) return 0.5000;
  if (idx < 14.5) return 0.8750;
  return 0.3750;
}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
if (vSeeThroughWorldPos.y > 1.4) {
  vec3 seg = uPlayerPos - uCameraPos;
  float segLenSq = max(dot(seg, seg), 0.001);
  float t = dot(vSeeThroughWorldPos - uCameraPos, seg) / segLenSq;
  if (t > 0.08 && t < 0.96) {
    vec3 closest = uCameraPos + seg * t;
    float dist = length(vSeeThroughWorldPos - closest);
    float heightMask = smoothstep(1.4, 2.8, vSeeThroughWorldPos.y);
    float fade = (1.0 - smoothstep(uFadeRadius * 0.32, uFadeRadius, dist)) * heightMask;
    if (fade > 0.04 && fade > bayer4x4(gl_FragCoord.xy)) {
      discard;
    }
  }
}`,
      );
  };

  return material;
}
