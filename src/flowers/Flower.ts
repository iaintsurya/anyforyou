import * as THREE from 'three';
import type { FlowerKind } from '../config';
import { createPetalGeometry, mergeGeometries } from '../geometry/petal';
import { RECIPES, RNG, PALETTE } from '../config';

type GeometryMap = Map<string, THREE.BufferGeometry>;

// Shared geometries per flower kind so every flower of the same kind
// reuses a single buffer geometry (drawn via InstancedMesh per flower).
const GEOMETRY_CACHE: GeometryMap = new Map();

function petalGeometry(kind: FlowerKind): THREE.BufferGeometry {
  const key = `petal-${kind}`;
  let geom = GEOMETRY_CACHE.get(key);
  if (!geom) {
    const r = RECIPES[kind];
    geom = createPetalGeometry({
      length: r.petalLength,
      width: r.petalWidth,
      curl: r.curl,
      segments: 10,
      widthSegs: 4,
    });
    GEOMETRY_CACHE.set(key, geom);
  }
  return geom;
}

function colourVariation(base: number, rng: RNG): number {
  const c = new THREE.Color(base);
  c.offsetHSL(0, rng.range(-0.12, 0.12), rng.range(-0.18, 0.18));
  return c.getHex();
}

/* ------------------------------------------------------------------ */
/*  Bud                                                               */
/* ------------------------------------------------------------------ */

export class Bud {
  readonly mesh: THREE.Mesh;
  readonly scale = new THREE.Vector3(0, 0, 0);

  constructor(_kind: FlowerKind, size: number, rng: RNG) {
    const sepal = new THREE.ConeGeometry(
      0.11 * size,
      0.26 * size,
      5,
      1,
      false,
    );
    const tip = new THREE.ConeGeometry(
      0.065 * size,
      0.18 * size,
      5,
      1,
      false,
    );
    tip.translate(0, 0.22 * size, 0);
    tip.rotateX(rng.range(-0.25, 0.25));
    tip.rotateZ(rng.range(-0.2, 0.2));

    const geometry = mergeGeometries([sepal, tip]);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      color: colourVariation(PALETTE.bud as number, rng),
      roughness: 0.9,
      metalness: 0,
      vertexColors: false,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
  }

  form(amount: number): void {
    // amount 0..1: bud swells into place
    const s = 0.35 + 0.65 * amount;
    this.scale.set(s, s, s);
    this.mesh.scale.copy(this.scale);
  }

  crack(amount: number): void {
    // slight opening of the bud tip just before a flower blooms
    this.mesh.rotation.z = Math.sin(amount * Math.PI) * 0.12;
    this.mesh.rotation.x = Math.cos(amount * Math.PI) * 0.08;
  }

  dispose(): void {
    (this.mesh.geometry as THREE.BufferGeometry).dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/* ------------------------------------------------------------------ */
/*  Flower                                                            */
/* ------------------------------------------------------------------ */

export class Flower {
  readonly group: THREE.Group;
  readonly kind: FlowerKind;
  recipe: typeof RECIPES[FlowerKind];
  readonly petals: THREE.InstancedMesh;
  readonly centre: THREE.Mesh;

  bloom = 0;
  private idle = false;
  private breathOffset = 0;

  private readonly petalCount: number;
  private readonly angleStep: number;
  private readonly matrices: THREE.Matrix4[] = [];

  private readonly rotZ = new THREE.Matrix4();
  private readonly rotX = new THREE.Matrix4();

  constructor(kind: FlowerKind, size: number, rng: RNG, position: THREE.Vector3) {
    this.kind = kind;
    this.recipe = RECIPES[kind];
    const count = Math.max(1, Math.round(this.recipe.petalCount * size));
    this.petalCount = count;
    this.angleStep = (Math.PI * 2) / count;

    const geometry = petalGeometry(kind);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff, // White base; instanceColor + vertexColor provide the hue
      vertexColors: true,
      side: THREE.DoubleSide,
    });

    this.petals = new THREE.InstancedMesh(geometry, material, count);
    this.petals.instanceMatrix.needsUpdate = true;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const c = new THREE.Color(this.recipe.color as number);
      c.offsetHSL(0, rng.range(-0.1, 0.1), rng.range(-0.15, 0.15));
      c.toArray(colors, i * 3);
    }
    this.petals.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);

    this.centre = this.buildCentre(kind, size, rng);

    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.group.scale.setScalar(size); // Scale flower by its size parameter
    this.group.add(this.petals);
    this.group.add(this.centre);

    this.breathOffset = rng.range(0, Math.PI * 2);

    for (let i = 0; i < count; i++) this.matrices.push(new THREE.Matrix4());
    this.updatePetalMatrices(0);
    this.centre.scale.set(0, 0, 0);
  }

  private buildCentre(
    kind: FlowerKind,
    size: number,
    rng: RNG,
  ): THREE.Mesh {
    const recipe = this.recipe;
    const cs = recipe.centerSize * size;

    if (kind === 'daisy') {
      const disk = new THREE.CylinderGeometry(cs, cs, 0.018 * size, 22);
      disk.rotateX(Math.PI / 2);
      const ring = new THREE.RingGeometry(cs * 0.5, cs * 0.95, 22);
      ring.rotateX(Math.PI / 2);
      const merged = mergeGeometries([disk, ring]);
      merged.computeVertexNormals();
      const material = new THREE.MeshStandardMaterial({
        color: colourVariation(this.recipe.colorDark as number, rng),
        roughness: 0.9,
        metalness: 0,
      });
      const mesh = new THREE.Mesh(merged, material);
      mesh.position.z = 0.02 * size;
      return mesh;
    }

    // Rose / blossom / star: receptacle with short stamens and anthers,
    // merged into a single geometry so the centre is one draw call.
    const receptacle = new THREE.SphereGeometry(cs * 0.55, 10, 10);
    const stamenCount = kind === 'rose' ? 8 : 5;
    const parts: THREE.BufferGeometry[] = [receptacle];

    const stamen = new THREE.CylinderGeometry(
      0.012 * size,
      0.006 * size,
      0.22 * size,
      4,
    );
    const anther = new THREE.SphereGeometry(0.02 * size, 6, 6);

    for (let i = 0; i < stamenCount; i++) {
      const a = (i / stamenCount) * Math.PI * 2;
      const s = stamen.clone();
      s.rotateZ(a);
      s.rotateX(Math.PI / 2 - 0.35);
      s.translate(
        Math.cos(a) * cs * 0.45,
        Math.sin(a) * cs * 0.45,
        0,
      );
      parts.push(s);

      const an = anther.clone();
      an.translate(
        Math.cos(a) * cs * 0.52,
        Math.sin(a) * cs * 0.52,
        0.245 * size,
      );
      parts.push(an);
    }

    const merged = mergeGeometries(parts);
    merged.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      color: colourVariation(this.recipe.colorDark as number, rng),
      roughness: 0.85,
      metalness: 0,
    });
    return new THREE.Mesh(merged, material);
  }

  /* Called by the timeline. value: 0..1 bloom progress for this flower. */
  setBloom(b: number): void {
    const value = Math.max(0, Math.min(1, b));
    this.bloom = value;
    if (value > 0.98 && !this.idle) this.idle = true;

    this.updatePetalMatrices(value);

    this.centre.scale.set(value, value, value);
    this.centre.position.z = 0.02 * this.recipe.centerSize * value;
  }

  private updatePetalMatrices(b: number): void {
    const { petalCount, angleStep, recipe } = this;
    const elevation = recipe.elevation;
    // Closed: petals point straight up (tight bud at centre).
    // Open: petals tilt back by `elevation`, radiating from centre.
    const xRot = -Math.PI / 2 + (Math.PI / 2 - elevation) * b;

    for (let i = 0; i < petalCount; i++) {
      const angle = i * angleStep;
      const m = this.matrices[i];
      m.identity();
      this.rotZ.makeRotationZ(angle);
      this.rotX.makeRotationX(xRot);
      m.premultiply(this.rotZ);
      m.premultiply(this.rotX);
      this.petals.setMatrixAt(i, m);
    }
    this.petals.instanceMatrix.needsUpdate = true;
  }

  idleBreath(t: number): void {
    if (!this.idle) return;
    const breath = 1 + 0.014 * Math.sin(t * 2.2 + this.breathOffset);
    const { petalCount, recipe } = this;
    const elevation = recipe.elevation;
    const xRot = -elevation;
    for (let i = 0; i < petalCount; i++) {
      const angle = i * this.angleStep;
      const m = this.matrices[i];
      m.identity();
      this.rotZ.makeRotationZ(angle);
      this.rotX.makeRotationX(xRot);
      m.premultiply(this.rotZ);
      m.premultiply(this.rotX);
      m.scale(new THREE.Vector3(breath, breath, breath));
      this.petals.setMatrixAt(i, m);
    }
    this.petals.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.petals.geometry.dispose();
    (this.petals.material as THREE.Material).dispose();
    (this.centre.geometry as THREE.BufferGeometry).dispose();
    (this.centre.material as THREE.Material).dispose();
  }
}
