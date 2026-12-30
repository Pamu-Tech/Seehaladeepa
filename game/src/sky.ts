import * as THREE from "three";

export const noise = `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float puffs(vec2 p){ return soft(p) * 0.55 + soft(p * 2.3 + 7.0) * 0.28 + soft(p * 5.1 + 3.0) * 0.17; }`;
export const skyColour = `
  uniform vec3 sun, haze, top, glow;
  vec3 skyColour(vec3 d){ float s = max(dot(d, sun), 0.0);
    return mix(haze, top, smoothstep(0.0, 0.55, d.y)) + glow * (pow(s, 5.0) * 0.25 + pow(s, 40.0) * 0.35); }`;

export type SkyUniforms = Record<"sun" | "haze" | "top" | "glow" | "cover" | "cloud" | "t", THREE.IUniform>;
/** A painted sky with soft clouds. All its colours can change slowly. */
export function makeSky(u: SkyUniforms) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: u,
    vertexShader: "varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4( mat3( modelViewMatrix ) * position, 1.0 ); gl_Position = p; }",
    fragmentShader: `${skyColour} ${noise} uniform float cover, t; uniform vec3 cloud; varying vec3 v;
      void main(){ vec3 d = normalize(v); vec3 c = skyColour(d);
        c += glow * smoothstep(0.9988, 0.9994, dot(d, sun)) * 3.0 * (1.0 - cover);
        if (d.y > 0.015) {
          vec2 p = d.xz / (d.y + 0.16) * 1.5 + vec2(t * 0.012, t * 0.004);
          float n = puffs(p);
          float edge = mix(0.68, 0.22, cover);
          float k = smoothstep(edge, edge + 0.16, n) * smoothstep(0.015, 0.16, d.y);
          float lit = 0.72 + 0.4 * smoothstep(0.0, 0.25, n - puffs(p + sun.xz * 0.16));
          c = mix(c, cloud * lit + glow * pow(max(dot(d, sun), 0.0), 8.0) * 0.4, k * 0.92);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m);
  s.frustumCulled = false;
  s.renderOrder = -1;
  return s;
}
