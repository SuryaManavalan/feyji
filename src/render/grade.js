// Colour grading inside the last pass that is there anyway (OutputPass): no pass of its own.
//   grade(composer) -> uniforms: uShadows / uLights (what dark and bright parts lean to; grey = nothing), uGrade (saturation, contrast, vignette, unused)
import * as THREE from 'three';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const GRADE = () => ({ uShadows: { value: new THREE.Vector3() }, uLights: { value: new THREE.Vector3(1, 1, 1) }, uGrade: { value: new THREE.Vector4(1, 1, 0, 0) } });
export function grade(composer) {
  const p = composer?.passes.find((x) => x instanceof OutputPass); if (!p) return GRADE();
  if (p.graded) return p.graded;
  const m = p.material, end = m.fragmentShader.lastIndexOf('}');
  Object.assign(m.uniforms, (p.graded = GRADE()));
  m.fragmentShader = `${m.fragmentShader.slice(0, end).replace('varying vec2 vUv;', 'varying vec2 vUv; uniform vec3 uShadows, uLights; uniform vec4 uGrade;')}
      vec3 g = gl_FragColor.rgb; float l = dot(g, vec3(0.299, 0.587, 0.114));
      g = mix(vec3(l), g, uGrade.x);
      g = mix(g, g * g * (3.0 - 2.0 * g), uGrade.y - 1.0);
      g = g * mix(vec3(1.0), uLights, smoothstep(0.25, 0.9, l)) + uShadows * (1.0 - l) * (1.0 - l);
      vec2 o = vUv - 0.5; g *= 1.0 - uGrade.z * smoothstep(0.18, 0.62, dot(o, o) * 1.3);
      gl_FragColor.rgb = g + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;      // a grain of dither: no bands in the sky
    }`;
  m.needsUpdate = true;
  return p.graded;
}
