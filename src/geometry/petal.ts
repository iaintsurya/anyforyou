import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/*  Petal geometry                                                    */
/*                                                                     */
/*  A petal is a tapered, slightly twisted ribbon drawn along a gentle */
/*  arc. The ribbon is built as a triangle strip so each petal has     */
/*  genuine 3D form: curvature, taper, and a subtle tip curl.          */
/* ------------------------------------------------------------------ */

interface PetalOptions {
  length: number;
  width: number;
  curl: number; // 0 = flat ribbon, 1 = strongly curled tip
  segments: number;
  widthSegs: number;
}

export function createPetalGeometry(opts: PetalOptions): THREE.BufferGeometry {
  const { length, width, curl, segments = 12, widthSegs = 4 } = opts;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];

  // Centre line of the petal: a quadratic arc rising from the base.
  const start = new THREE.Vector3(0, 0, 0);
  const control = new THREE.Vector3(0.18 * length, length * 0.45, 0);
  const end = new THREE.Vector3(0.5 * length, length * 0.92, 0);
  const curve = new THREE.QuadraticBezierCurve3(start, control, end);

  const tmp = new THREE.Vector3();
  const up = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const centre = curve.getPoint(t, tmp);
    const tangent = curve.getTangent(t, tmp).normalize();
    // Normal in the XY plane, pointing to the side of the ribbon.
    let normal = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
    if (normal.dot(up) < 0) normal.negate();

    // Twist the ribbon along its length so the tip curls slightly out of plane.
    const twist = curl * Math.sin(Math.PI * t) * 0.25;
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);
    const twisted = new THREE.Vector3(
      normal.x * cosT - normal.y * sinT,
      normal.x * sinT + normal.y * cosT,
      normal.z * cosT + sinT * 0.15,
    ).normalize();

    const taper = 1 - 0.55 * t; // petal narrows toward the tip
    const halfWidth = (width * taper) / 2;

    for (let w = 0; w <= widthSegs; w++) {
      const side = (w / widthSegs) * 2 - 1; // -1 .. 1
      const offset = twisted.clone().multiplyScalar(side * halfWidth);
      const pos = centre.clone().add(offset);
      positions.push(pos.x, pos.y, pos.z);
      normals.push(twisted.x, twisted.y, twisted.z);

      // Colour falls off gently from the centre line to the edges so a
      // subtle vein reads through the lighting.
      const edge = 1 - Math.abs(side);
      colors.push(0.8 + 0.2 * edge, 0.8 + 0.2 * edge, 0.8 + 0.2 * edge);
      uvs.push(i / segments, (w / widthSegs + 1) / 2);
    }
  }

  const indices: number[] = [];
  const row = widthSegs + 1;
  for (let i = 0; i < segments; i++) {
    for (let w = 0; w < widthSegs; w++) {
      const a = i * row + w;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/* ------------------------------------------------------------------ */
/*  Merge helper — combine several geometries into one                */
/* ------------------------------------------------------------------ */

export function mergeGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const uv: number[] = [];

  for (const geom of geometries) {
    const pos = geom.attributes.position.array as unknown as number[];
    const norAttr = geom.attributes.normal;
    const nor = norAttr ? (norAttr.array as unknown as number[]) : new Float32Array(pos.length).fill(0);
    const colAttr = geom.attributes.color;
    const col = colAttr ? (colAttr.array as unknown as number[]) : new Float32Array(pos.length).fill(1);
    const uvs = geom.attributes.uv ? (geom.attributes.uv.array as unknown as number[]) : null;

    position.push(...pos);
    normal.push(...(nor as number[]));
    color.push(...(col as number[]));
    if (uvs) uv.push(...uvs);
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  if (uv.length) merged.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return merged;
}

/* ------------------------------------------------------------------ */
/*  Leaf geometry                                                     */
/*                                                                     */
/*  A tapered, curved leaf ribbon with a central vein read via colour. */
/* ------------------------------------------------------------------ */

interface LeafOptions {
  length: number;
  width: number;
  curve: number; // side-to-side curve strength
  segments: number;
}

export function createLeafGeometry(opts: LeafOptions): THREE.BufferGeometry {
  const { length, width, curve: curveStrength, segments = 10 } = opts;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  const start = new THREE.Vector3(0, 0, 0);
  const control = new THREE.Vector3(curveStrength * 0.35 * length, length * 0.5, 0);
  const end = new THREE.Vector3(curveStrength * 0.7 * length, length * 0.95, 0);
  const curve = new THREE.QuadraticBezierCurve3(start, control, end);

  const tmp = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const centre = curve.getPoint(t, tmp);
    const tangent = curve.getTangent(t, tmp).normalize();
    const normal = new THREE.Vector3(-tangent.y, tangent.x, 0).normalize();
    const taper = 1 - 0.7 * t;
    const halfWidth = (width * taper) / 2;
    for (const side of [-1, 1]) {
      const pos = centre.clone().add(normal.multiplyScalar(side * halfWidth));
      positions.push(pos.x, pos.y, pos.z);
      normals.push(0, 0, 1);
      // Vein: darker at the centre line, lighter toward edges
      const vein = 1 - Math.abs(side);
      const g = 0.45 + 0.35 * vein;
      colors.push(0.3, g, 0.3);
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = c + 1;
    indices.push(a, b, c, b, d, c);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

/* ------------------------------------------------------------------ */
/*  Stem geometry                                                     */
/*                                                                     */
/*  A tapered tube built along a cubic bezier curve. Growth is driven  */
/*  by scaling vertex Y toward the base (revealed from the ground up)  */
/*  via the `origPosition` attribute and a per-frame update.           */
/* ------------------------------------------------------------------ */

interface StemOptions {
  height: number;
  lean: number;
  baseRadius: number;
  segments: number;
  radialSegments: number;
}

export function createStemGeometry(opts: StemOptions): THREE.BufferGeometry {
  const { height, lean, baseRadius = 0.055, segments = 24, radialSegments = 7 } = opts;
  const start = new THREE.Vector3(0, 0, 0);
  const control1 = new THREE.Vector3(lean * height * 0.3, height * 0.35, 0);
  const control2 = new THREE.Vector3(lean * height * 0.75, height * 0.7, 0);
  const end = new THREE.Vector3(lean * height, height, 0);
  const curve = new THREE.CubicBezierCurve3(start, control1, control2, end);

  const positions: number[] = [];
  const normals: number[] = [];
  const origY: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    // Radius tapers toward the tip.
    const radius = baseRadius * (1 - 0.65 * t);
    // Frame: normal + binormal perpendicular to the tangent.
    const normal = new THREE.Vector3(
      Math.abs(tangent.x) > 0.9 ? 0 : 1,
      0,
      0,
    ).cross(tangent).normalize();
    const binormal = normal.cross(tangent).normalize();

    for (let j = 0; j < radialSegments; j++) {
      const angle = (j / radialSegments) * Math.PI * 2;
      const offset = normal
        .clone()
        .multiplyScalar(Math.cos(angle) * radius)
        .add(binormal.clone().multiplyScalar(Math.sin(angle) * radius));
      const pos = point.clone().add(offset);
      positions.push(pos.x, pos.y, pos.z);
      normals.push(offset.x / radius, 0, offset.z / radius);
      origY.push(pos.y);
    }
  }

  for (let i = 0; i < segments; i++) {
    const row = radialSegments;
    for (let j = 0; j < radialSegments; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      const bWrapped = i === segments - 1 ? j : b;
      const dWrapped = i === segments - 1 ? row + j : d;
      if (i < segments - 1) {
        indices.push(a, bWrapped, c, bWrapped, dWrapped, c);
      } else {
        // close the top cap as a triangle fan would be complex; instead
        // degenerate faces keep indexing simple without visible holes.
        indices.push(a, bWrapped, c);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('origY', new THREE.Float32BufferAttribute(origY, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
