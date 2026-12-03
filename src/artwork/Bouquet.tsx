import * as THREE from 'three';
import { Stem } from '../stems/stems';
import { Leaf } from '../stems/stems';
import { Bud } from '../flowers/Flower';
import { Flower } from '../flowers/Flower';
import type { FlowerKind } from '../config';
import {
  composition,
  TIMELINE,
  RNG,
  easeInOutCubic,
  easeOutCubic,
} from '../config';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface BudItem {
  mesh: THREE.Mesh;
  bud: Bud;
  amount: number;
}

/* ------------------------------------------------------------------ */
/*  Bouquet — the complete generative arrangement                     */
/* ------------------------------------------------------------------ */

export class Bouquet {
  readonly group: THREE.Group;
  readonly mobile: boolean;
  readonly stems: Stem[] = [];
  readonly flowers: Flower[] = [];
  readonly buds: BudItem[] = [];
  private readonly rng: RNG;
  private readonly flowerBloomStarts: number[] = [];

  constructor({ mobile }: { mobile: boolean }) {
    this.mobile = mobile;
    this.rng = new RNG(mobile ? 21 : 7);
    this.group = new THREE.Group();

    const comp = composition(mobile);
    const scale = mobile ? 0.78 : 1.0;

    // --- main stems -------------------------------------------------
    comp.stems.forEach((spec) => {
      const stem = new Stem(
        {
          baseX: spec.baseX * scale,
          height: spec.height * scale,
          lean: spec.lean,
        },
        this.rng,
      );
      this.group.add(stem.mesh);
      this.stems.push(stem);

      // leaves along the stem
      for (let j = 0; j < spec.leaves; j++) {
        const t = 0.22 + (j / Math.max(1, spec.leaves - 1)) * 0.62;
        const side = j % 2 === 0 ? 1 : -1;
        const size = this.rng.range(0.75, 1.15);
        const point = stem.pointAt(t, new THREE.Vector3());
        const tangent = stem.tangentAt(t, new THREE.Vector3());
        const leaf = new Leaf(point.clone(), tangent, side, size * scale, this.rng);
        stem.leaves.push(leaf);
        this.group.add(leaf.mesh);
      }

      // branches
      spec.branches.forEach((branch) => this.addBranch(stem, branch, scale));

      // top flower
      if (spec.topKind) {
        const top = stem.pointAt(1, new THREE.Vector3());
        this.addFlower(spec.topKind, spec.topSize * scale, top);
      }
    });

    // --- filler stems -----------------------------------------------
    comp.fillers.forEach((filler) => {
      const stem = new Stem(
        {
          baseX: filler.baseX * scale,
          height: filler.height * scale,
          lean: filler.lean,
        },
        this.rng,
      );
      this.group.add(stem.mesh);
      this.stems.push(stem);
      const top = stem.pointAt(1, new THREE.Vector3());
      if (filler.kind === 'bud') {
        this.addBud(top);
      } else {
        this.addFlower(filler.kind, filler.size * scale, top);
      }
    });

    // deterministic bloom stagger: higher flowers open earlier
    this.flowers.forEach((_f, i) => {
      this.flowerBloomStarts.push(
        TIMELINE.flowers.start + (i / Math.max(1, this.flowers.length)) * TIMELINE.flowers.span,
      );
    });
  }

  private addBranch(
    parent: Stem,
    branch: { at: number; length: number; lean: number; kind: FlowerKind | 'bud'; size: number },
    scale: number,
  ): void {
    const point = parent.pointAt(branch.at, new THREE.Vector3());
    const tangent = parent.tangentAt(branch.at, new THREE.Vector3());

    const height = branch.length * scale;
    const branchStem = new Stem({ baseX: 0, height, lean: branch.lean }, this.rng);
    const align = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      tangent,
    );
    branchStem.mesh.quaternion.copy(align);
    branchStem.mesh.position.copy(point);
    this.group.add(branchStem.mesh);
    parent.branches.push({ mesh: branchStem.mesh, grow: 0, targetGrow: 1 });

    const tip = branchStem.pointAt(1, new THREE.Vector3());
    const worldTip = tip.clone().applyQuaternion(align).add(point);

    if (branch.kind === 'bud') {
      this.addBud(worldTip);
    } else {
      this.addFlower(branch.kind, branch.size * scale, worldTip);
    }
  }

  private addFlower(kind: FlowerKind, size: number, position: THREE.Vector3): void {
    const flower = new Flower(kind, size, this.rng, position);
    this.group.add(flower.group);
    this.flowers.push(flower);
  }

  private addBud(position: THREE.Vector3): void {
    const bud = new Bud('cluster', this.rng.range(0.5, 0.8), this.rng);
    bud.mesh.position.copy(position);
    // buds hang slightly below the branch tip
    bud.mesh.position.y -= 0.06;
    this.group.add(bud.mesh);
    this.buds.push({ mesh: bud.mesh, bud, amount: 0 });
  }

  /* ------------------------------------------------------------------ */
  /*  Animation timeline                                                */
  /* ------------------------------------------------------------------ */

  update(t: number): void {
    const idle = t >= TIMELINE.idleFrom;

    // --- stems grow -------------------------------------------------
    this.stems.forEach((stem, i) => {
      const start = TIMELINE.stems.start + i * TIMELINE.stems.step;
      const grow = idle
        ? 1
        : easeInOutCubic(clamp((t - start) / TIMELINE.stems.dur, 0, 1));
      stem.growTo(grow);
    });

    // --- branches grow (after their parent stem) --------------------
    this.stems.forEach((stem, si) => {
      stem.branches.forEach((branch, bi) => {
        const start =
          TIMELINE.stems.start +
          si * TIMELINE.stems.step +
          TIMELINE.branches.startOffset +
          bi * 0.35;
        const grow = idle
          ? 1
          : easeInOutCubic(clamp((t - start) / TIMELINE.branches.dur, 0, 1));
        branch.mesh.scale.set(grow, grow, grow);
      });
    });

    // --- leaves unfold ----------------------------------------------
    let leafIndex = 0;
    this.stems.forEach((stem) => {
      stem.leaves.forEach((leaf) => {
        const start = TIMELINE.leaves.start + leafIndex * TIMELINE.leaves.step;
        const amount = idle
          ? 1
          : easeInOutCubic(clamp((t - start) / TIMELINE.leaves.dur, 0, 1));
        leaf.unfold(amount);
        leafIndex++;
      });
    });

    // --- buds form --------------------------------------------------
    this.buds.forEach((budItem, i) => {
      const start = TIMELINE.buds.start + i * TIMELINE.buds.step;
      const amount = idle
        ? 1
        : easeOutCubic(clamp((t - start) / TIMELINE.buds.dur, 0, 1));
      budItem.bud.form(amount);
      // gentle rise as the bud swells
      budItem.mesh.position.y =
        budItem.mesh.position.y; // base position set at construction
      budItem.mesh.scale.setScalar(1 + 0.05 * Math.sin(t * 3 + i));
    });

    // --- flowers bloom ----------------------------------------------
    this.flowers.forEach((flower, i) => {
      const start = this.flowerBloomStarts[i];
      const b = idle
        ? 1
        : easeOutCubic(clamp((t - start) / TIMELINE.flowers.dur, 0, 1));
      flower.setBloom(Math.max(0, b));
    });

    // --- idle motion ------------------------------------------------
    if (idle) {
      const idleT = t - TIMELINE.idleFrom;
      this.stems.forEach((stem, i) => stem.idleSway(idleT, i));
      let li = 0;
      this.stems.forEach((stem) => {
        stem.leaves.forEach((leaf) => {
          leaf.idleBreath(idleT, li);
          li++;
        });
      });
      this.flowers.forEach((flower) => flower.idleBreath(idleT));
    }
  }

  dispose(): void {
    this.stems.forEach((s) => s.dispose());
    this.flowers.forEach((f) => f.dispose());
    this.buds.forEach((b) => b.bud.dispose());
  }
}
