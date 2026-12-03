import * as THREE from 'three';
import { createStemGeometry, createLeafGeometry } from '../geometry/petal';
import { RNG, PALETTE, easeInOutCubic } from '../config';

const BOTTOM_Y = -1.45; // shared bouquet base, stems grow from here

/* ------------------------------------------------------------------ */
/*  Leaf                                                              */
/* ------------------------------------------------------------------ */

export class Leaf {
  readonly mesh: THREE.Mesh;
  private unfolded = false;
  private readonly baseY: number;
  private readonly stand: THREE.Quaternion;
  private readonly side: number;
  private readonly size: number;

  constructor(
    position: THREE.Vector3,
    stemTangent: THREE.Vector3,
    _side: number,
    _size: number,
    rng: RNG,
  ) {
    this.side = _side;
    this.size = _size;
    const geometry = createLeafGeometry({
      length: 0.28 * _size,
      width: 0.11 * _size,
      curve: _side * rng.range(0.35, 0.85),
      segments: 10,
    });
    const material = new THREE.MeshStandardMaterial({
      color: colourVariation(PALETTE.leaf as number, rng),
      roughness: 0.85,
      metalness: 0,
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.copy(position);
    this.baseY = position.y;
    this.mesh.scale.set(this.size, 0.35, this.size); // start furled against the stem

    // Stand the leaf up from the stem along the local tangent.
    this.stand = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      stemTangent,
    );
    this.mesh.quaternion.copy(this.stand);

    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  unfold(amount: number): void {
    // amount 0..1: furled flat -> scale open -> rotate outward around the stem.
    const s = 0.35 + 0.65 * easeInOutCubic(amount);
    const rotate = this.side * 0.55 * easeInOutCubic(amount);
    this.mesh.scale.set(this.size, s, this.size);
    const q = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      rotate,
    );
    this.mesh.quaternion.copy(q).premultiply(this.stand);
    this.unfolded = amount > 0.98;
  }

  idleBreath(t: number, index: number): void {
    if (!this.unfolded) return;
    this.mesh.position.y = this.baseY + 0.018 * Math.sin(t * 1.6 + index);
    const q = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      0.012 * Math.sin(t * 1.3 + index * 1.7),
    );
    this.mesh.quaternion.copy(q).premultiply(this.stand);
  }

  dispose(): void {
    (this.mesh.geometry as THREE.BufferGeometry).dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

function colourVariation(base: number, rng: RNG): number {
  const c = new THREE.Color(base);
  c.offsetHSL(rng.range(-0.06, 0.06), rng.range(-0.15, 0.15), rng.range(-0.2, 0.2));
  return c.getHex();
}

/* ------------------------------------------------------------------ */
/*  Stem                                                              */
/* ------------------------------------------------------------------ */

export interface BranchItem {
  mesh: THREE.Mesh;
  grow: number;
  targetGrow: number;
}

export class Stem {
  readonly mesh: THREE.Mesh;
  readonly branches: BranchItem[] = [];
  readonly leaves: Leaf[] = [];
  readonly curve: THREE.CubicBezierCurve3;

  grow = 0;

  constructor(spec: { baseX: number; height: number; lean: number }, rng: RNG) {
    const { baseX, height, lean } = spec;
    const geometry = createStemGeometry({
      height,
      lean,
      baseRadius: rng.range(0.045, 0.07),
      segments: 22,
      radialSegments: 7,
    });
    const material = new THREE.MeshStandardMaterial({
      color: colourVariation(PALETTE.stem as number, rng),
      roughness: 0.88,
      metalness: 0,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.position.set(baseX, BOTTOM_Y, 0);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;

    const start = new THREE.Vector3(0, 0, 0);
    const c1 = new THREE.Vector3(lean * height * 0.3, height * 0.35, 0);
    const c2 = new THREE.Vector3(lean * height * 0.75, height * 0.7, 0);
    const end = new THREE.Vector3(lean * height, height, 0);
    this.curve = new THREE.CubicBezierCurve3(start, c1, c2, end);
  }

  pointAt(t: number, out: THREE.Vector3): THREE.Vector3 {
    return this.curve.getPoint(t, out);
  }

  tangentAt(t: number, out: THREE.Vector3): THREE.Vector3 {
    return this.curve.getTangent(t, out).normalize();
  }

  growTo(amount: number): void {
    this.grow = amount;
    this.applyGrow();
  }

  private applyGrow(): void {
    // Reveal the tube from the ground up by compressing vertex Y toward 0.
    const geometry = this.mesh.geometry as THREE.BufferGeometry & {
      attributes: { origY: { array: Float32Array }; position: { array: Float32Array; needsUpdate: boolean } };
    };
    const positions = geometry.attributes.position.array;
    const origins = geometry.attributes.origY.array;
    for (let i = 0; i < positions.length; i += 3) {
      positions[i + 1] = origins[i / 3] * this.grow;
    }
    geometry.attributes.position.needsUpdate = true;
    this.mesh.rotation.z = 0;
  }

  idleSway(t: number, index: number): void {
    const amp = 0.025 + 0.015 * Math.sin(index);
    const angle = Math.sin(t * (0.55 + index * 0.18) + index * 2.1) * amp;
    this.mesh.rotation.z = angle;
  }

  dispose(): void {
    (this.mesh.geometry as THREE.BufferGeometry).dispose();
    (this.mesh.material as THREE.Material).dispose();
    for (const b of this.branches) {
      (b.mesh.geometry as THREE.BufferGeometry).dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    for (const leaf of this.leaves) leaf.dispose();
  }
}
