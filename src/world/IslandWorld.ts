import * as THREE from 'three';
import { addInkOutline, createToonMaterial } from '../core/IllustrationStyle';
import { FruitKind, InteractionPrompt, WorldCollider } from '../types';
import { IslandTerrain } from './IslandTerrain';
import {
  CozyCottage,
  createBench,
  createBush,
  createCottage,
  createFlowerCluster,
  createRock,
  createSignpost,
  createStarfish,
  createStreetLamp,
  FallenFruit,
  FlowerCluster,
  FRUIT_META,
  FruitTree,
  StreetLamp,
} from './PropsFactory';

interface SmokePuff {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  vx: number;
  vz: number;
}

interface SparkleBurst {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  age: number;
  maxAge: number;
}

export class IslandWorld {
  public readonly group = new THREE.Group();
  public readonly terrain: IslandTerrain;
  public readonly colliders: WorldCollider[] = [];

  private readonly trees: FruitTree[] = [];
  private readonly fallenFruits: FallenFruit[] = [];
  private readonly flowers: FlowerCluster[] = [];
  private readonly streetLamps: StreetLamp[] = [];
  private readonly cottage: CozyCottage;

  private readonly smokePuffs: SmokePuff[] = [];
  private readonly smokeGeo = new THREE.SphereGeometry(0.26, 8, 6);
  private readonly smokeMat = createToonMaterial({
    color: 0xfffaf2,
    transparent: true,
    opacity: 0.72,
  });
  private smokeTimer = 0;

  private readonly sparkles: SparkleBurst[] = [];
  private readonly sparkleGeo = new THREE.OctahedronGeometry(0.11, 0);

  constructor() {
    this.terrain = new IslandTerrain();
    this.group.add(this.terrain.group);

    // 1. Cozy Red-Roof Cottage at north-center
    this.cottage = createCottage(0, -7.8);
    this.group.add(this.cottage.group);
    this.colliders.push({ type: 'box', x: 0, z: -7.8, halfW: 2.75, halfD: 2.35 });
    // Fence & mailbox side colliders
    this.colliders.push({ type: 'circle', x: 2.85, z: -5.65, radius: 0.45 });
    this.colliders.push({ type: 'box', x: -3.4, z: -6.6, halfW: 0.72, halfD: 0.28 });
    this.colliders.push({ type: 'box', x: 3.6, z: -6.6, halfW: 0.72, halfD: 0.28 });

    // 2. Curated Fruit Tree Groves (Apple, Orange, Peach)
    const treePlacements: [number, number, FruitKind, number][] = [
      [-10.8, -7.2, 'apple', 1.05],
      [-7.2, -3.5, 'orange', 0.96],
      [-12.0, 0.8, 'peach', 1.02],
      [-9.2, 6.4, 'apple', 0.98],
      [-5.6, 9.2, 'orange', 1.04],
      [10.2, -7.0, 'peach', 1.04],
      [7.4, -2.8, 'apple', 0.95],
      [11.8, 2.2, 'orange', 1.02],
      [8.6, 7.6, 'peach', 1.0],
    ];

    for (const [tx, tz, kind, scale] of treePlacements) {
      const tree = new FruitTree(tx, tz, kind, scale);
      this.trees.push(tree);
      this.group.add(tree.group);
      this.colliders.push({ type: 'circle', x: tx, z: tz, radius: 0.65 * scale });
    }

    // 3. Cozy Plaza Furniture & Street Lamps
    const lampCoords: [number, number, number][] = [
      [-3.4, -2.0, 0],
      [3.4, -2.0, 0],
      [-2.8, 10.6, 0],
      [1.35, 21.8, -0.08], // Pier end lantern!
    ];
    for (const [lx, lz, ly] of lampCoords) {
      const lamp = createStreetLamp(lx, lz, ly);
      this.streetLamps.push(lamp);
      this.group.add(lamp.group);
      this.colliders.push({ type: 'circle', x: lx, z: lz, radius: 0.34 });
    }

    // Wooden bench near the plaza
    const bench = createBench(4.3, 2.6, -0.55);
    this.group.add(bench);
    this.colliders.push({ type: 'circle', x: 4.3, z: 2.6, radius: 0.95 });

    // Wooden signpost near plaza south-west
    const signpost = createSignpost(-3.8, 3.6);
    this.group.add(signpost);
    this.colliders.push({ type: 'circle', x: -3.8, z: 3.6, radius: 0.35 });

    // 4. Rocks & Flowering Bushes
    const rockCoords: [number, number, number][] = [
      [-13.5, -4.0, 1.0],
      [13.4, -2.5, 1.15],
      [12.4, 8.2, 0.85],
      [-12.8, 8.8, 0.92],
    ];
    for (const [rx, rz, rs] of rockCoords) {
      this.group.add(createRock(rx, rz, rs));
      this.colliders.push({ type: 'circle', x: rx, z: rz, radius: 0.72 * rs });
    }

    const bushCoords: [number, number, boolean][] = [
      [-5.6, -8.2, true],
      [5.8, -8.4, true],
      [-13.8, 4.4, false],
      [13.8, 5.4, true],
      [5.4, 9.8, false],
    ];
    for (const [bx, bz, berries] of bushCoords) {
      this.group.add(createBush(bx, bz, berries));
      this.colliders.push({ type: 'circle', x: bx, z: bz, radius: 0.72 });
    }

    // 5. Pastel Flower Patches
    const flowerSpecs: [number, number, number][] = [
      [-5.2, -5.0, 0xff85a1],
      [-4.6, -4.2, 0xffdf6b],
      [5.0, -4.8, 0xffffff],
      [5.6, -4.0, 0xff756b],
      [-6.8, 2.6, 0xffdf6b],
      [-7.6, 3.4, 0xff85a1],
      [6.4, 3.8, 0xff85a1],
      [7.2, 4.6, 0xffffff],
      [-3.4, 8.0, 0xff756b],
      [3.5, 8.2, 0xffdf6b],
      [-10.4, -2.4, 0xffffff],
      [10.0, -0.6, 0xff85a1],
    ];
    for (const [fx, fz, color] of flowerSpecs) {
      const cluster = createFlowerCluster(fx, fz, color);
      this.flowers.push(cluster);
      this.group.add(cluster.group);
    }

    // 6. Cute beach starfish decorations
    this.group.add(createStarfish(-9.5, 14.4, 0xff8c69));
    this.group.add(createStarfish(11.2, 14.1, 0xffb3c1));
    this.group.add(createStarfish(18.6, 4.2, 0xffd166));
    this.group.add(createStarfish(-18.4, -3.5, 0xff8c69));
  }

  public getNearestInteraction(playerPos: THREE.Vector3): {
    type: 'fruit' | 'tree';
    target: FallenFruit | FruitTree;
    prompt: InteractionPrompt;
  } | null {
    // Priority 1: Pick up nearby settled fallen fruit
    let closestFruit: FallenFruit | null = null;
    let closestFruitDist = 2.05;

    for (const fruit of this.fallenFruits) {
      if (fruit.collected || !fruit.settled) continue;
      const dist = Math.hypot(fruit.position.x - playerPos.x, fruit.position.z - playerPos.z);
      if (dist < closestFruitDist) {
        closestFruitDist = dist;
        closestFruit = fruit;
      }
    }

    if (closestFruit) {
      const meta = FRUIT_META[closestFruit.kind];
      return {
        type: 'fruit',
        target: closestFruit,
        prompt: {
          label: `撿起${meta.nameZh}`,
          keyHint: 'Space / E',
          emoji: meta.emoji,
        },
      };
    }

    // Priority 2: Shake nearby fruit tree
    let closestTree: FruitTree | null = null;
    let closestTreeDist = 2.75;

    for (const tree of this.trees) {
      const dist = Math.hypot(tree.position.x - playerPos.x, tree.position.z - playerPos.z);
      if (dist < closestTreeDist) {
        closestTreeDist = dist;
        closestTree = tree;
      }
    }

    if (closestTree) {
      const meta = FRUIT_META[closestTree.kind];
      const hasFruit = closestTree.hasHangingFruits();
      return {
        type: 'tree',
        target: closestTree,
        prompt: {
          label: hasFruit ? `搖晃${meta.nameZh}樹` : '搖晃樹幹（果實生長中）',
          keyHint: 'Space / E',
          emoji: hasFruit ? meta.emoji : '🌳',
        },
      };
    }

    return null;
  }

  /**
   * Executes interaction at player position. Returns picked FruitKind if a fruit was collected.
   */
  public triggerInteraction(playerPos: THREE.Vector3): {
    action: 'picked' | 'shook' | 'none';
    fruitKind?: FruitKind;
  } {
    const nearest = this.getNearestInteraction(playerPos);
    if (!nearest) return { action: 'none' };

    if (nearest.type === 'fruit') {
      const fruit = nearest.target as FallenFruit;
      fruit.collected = true;
      this.group.remove(fruit.mesh);
      this.spawnSparkles(fruit.position, FRUIT_META[fruit.kind].color);
      return { action: 'picked', fruitKind: fruit.kind };
    }

    const tree = nearest.target as FruitTree;
    const dropped = tree.shake(playerPos);
    for (const f of dropped) {
      this.fallenFruits.push(f);
      this.group.add(f.mesh);
    }
    this.spawnSparkles(
      new THREE.Vector3(tree.position.x, 2.5, tree.position.z),
      dropped.length > 0 ? FRUIT_META[tree.kind].color : 0x72cc50
    );
    return { action: 'shook' };
  }

  private spawnSparkles(origin: THREE.Vector3, color: number): void {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(this.sparkleGeo, mat);
      mesh.position.copy(origin);
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 1.6 + Math.random() * 1.4;
      this.group.add(mesh);
      this.sparkles.push({
        mesh,
        velocity: new THREE.Vector3(Math.cos(angle) * speed, 2.2 + Math.random() * 1.6, Math.sin(angle) * speed),
        age: 0,
        maxAge: 0.55 + Math.random() * 0.2,
      });
    }
  }

  private updateSmoke(dt: number): void {
    this.smokeTimer += dt;
    if (this.smokeTimer >= 0.72) {
      this.smokeTimer = 0;
      const puff = new THREE.Mesh(this.smokeGeo, this.smokeMat.clone());
      puff.position.copy(this.cottage.chimneyTop);
      puff.scale.setScalar(0.55);
      addInkOutline(puff, 0.036, 0x735648);
      this.group.add(puff);
      this.smokePuffs.push({
        mesh: puff,
        age: 0,
        maxAge: 2.8,
        vx: 0.22 + Math.random() * 0.16,
        vz: -0.1 + Math.random() * 0.2,
      });
    }

    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.smokePuffs.splice(i, 1);
        continue;
      }
      const progress = p.age / p.maxAge;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += 0.88 * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(0.55 + progress * 1.65);
      (p.mesh.material as THREE.MeshToonMaterial).opacity = (1 - progress) * 0.65;
    }
  }

  private updateFallenFruits(dt: number, elapsed: number): void {
    for (let i = this.fallenFruits.length - 1; i >= 0; i--) {
      const f = this.fallenFruits[i];
      if (f.collected) {
        this.fallenFruits.splice(i, 1);
        continue;
      }

      if (!f.settled) {
        f.velocity.y -= 13.5 * dt;
        f.position.addScaledVector(f.velocity, dt);
        const groundY = this.terrain.getSurfaceY(f.position.x, f.position.z) + 0.24;
        if (f.position.y <= groundY) {
          f.position.y = groundY;
          if (Math.abs(f.velocity.y) > 1.4) {
            f.velocity.y = -f.velocity.y * 0.38;
            f.velocity.x *= 0.55;
            f.velocity.z *= 0.55;
          } else {
            f.velocity.set(0, 0, 0);
            f.settled = true;
          }
        }
        f.mesh.position.copy(f.position);
        f.mesh.rotation.x += dt * 4.5;
      } else {
        // Gentle inviting hover bob once on the grass
        const bob = Math.sin(elapsed * 3.0 + f.bobPhase) * 0.04;
        f.mesh.position.set(f.position.x, f.position.y + bob, f.position.z);
        f.mesh.rotation.x = THREE.MathUtils.lerp(f.mesh.rotation.x, 0, 0.12);
        f.mesh.rotation.y += dt * 0.9;
      }
    }
  }

  private updateSparkles(dt: number): void {
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.group.remove(s.mesh);
        this.sparkles.splice(i, 1);
        continue;
      }
      s.velocity.y -= 7.5 * dt;
      s.mesh.position.addScaledVector(s.velocity, dt);
      const scale = 1 - s.age / s.maxAge;
      s.mesh.scale.setScalar(Math.max(scale, 0.01));
      s.mesh.rotation.y += dt * 6;
    }
  }

  public update(dt: number, elapsed: number, nightGlow: number, snowFactor: number): void {
    this.terrain.update(elapsed, nightGlow, snowFactor);
    this.cottage.setNightGlow(nightGlow);
    this.cottage.setSnowFactor(snowFactor);

    for (const lamp of this.streetLamps) {
      lamp.setNightGlow(nightGlow);
    }

    for (const tree of this.trees) {
      tree.update(dt, snowFactor);
    }

    for (const f of this.flowers) {
      f.group.rotation.z = Math.sin(elapsed * 2.1 + f.phase) * 0.06;
    }

    this.updateFallenFruits(dt, elapsed);
    this.updateSmoke(dt);
    this.updateSparkles(dt);
  }
}
