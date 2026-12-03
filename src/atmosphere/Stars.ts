import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Stars                                                             */
/*                                                                     */
/*  Sparse, subtle stars behind the bouquet. Depth-scaled point sizes   */
/*  and a slow twinkle give atmosphere without competing with the       */
/*  flowers.                                                           */
/* ------------------------------------------------------------------ */

const vertexShader = `
attribute float aPhase;
attribute float aSpeed;
uniform float uTime;
varying float vAlpha;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  // Points farther away are drawn smaller for a gentle sense of depth.
  float size = (0.010 + 0.006 * sin(uTime * 0.45)) * (28.0 / -mvPosition.z);
  gl_PointSize = size;
  gl_Position = projectionMatrix * mvPosition;
  // Slow, asynchronous twinkle.
  vAlpha = 0.25 + 0.55 * (0.5 + 0.5 * sin(uTime * aSpeed + aPhase));
}
`;

const fragmentShader = `
varying float vAlpha;
void main() {
  if (length(gl_PointCoord - vec2(0.5)) > 0.5) discard;
  gl_FragColor = vec4(1.0, 1.0, 0.96, vAlpha);
}
`;

export class Stars {
  readonly points: THREE.Points;
  private readonly material: THREE.ShaderMaterial;

  constructor(count = 220) {
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Scatter stars in a volume behind and around the bouquet.
      positions[i * 3] = (Math.random() - 0.5) * 26; // x
      positions[i * 3 + 1] = -1.0 + Math.random() * 10; // y
      positions[i * 3 + 2] = -14 - Math.random() * 42; // z (behind)
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.5 + Math.random() * 1.5;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
    geometry.setAttribute('aSpeed', new THREE.Float32BufferAttribute(speeds, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    });

    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 0;
  }

  update(t: number): void {
    this.material.uniforms.uTime = { value: t };
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
