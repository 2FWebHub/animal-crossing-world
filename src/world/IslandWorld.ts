import * as THREE from 'three';
import { createCurvedBasicMaterial, createToonMaterial } from '../core/IllustrationStyle';
import { FruitKind, InteractionPrompt, MapLandmark, WorldCollider } from '../types';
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
import {
  AnimatedBuilding,
  createBakeryCafe,
  createGeneralStore,
  createLighthouse,
  createMuseum,
  createNeighborHouse,
  createNoticeBoard,
  createTownFountain,
  createTownHall,
  createWindmill,
} from './TownBuildings';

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
  public readonly landmarks: MapLandmark[] = [];

  private readonly trees: FruitTree[] = [];
  private readonly fallenFruits: FallenFruit[] = [];
  private readonly flowers: FlowerCluster[] = [];
  private readonly streetLamps: StreetLamp[] = [];
  private readonly animatedBuildings: AnimatedBuilding[] = [];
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

    // =========================================================
    // 1. CENTRAL PLAZA & TOWN HALL (中央廣場與小鎮服務處)
    // =========================================================
    const townHall = createTownHall(0, -11.8);
    this.addBuilding(townHall);
    this.colliders.push({ type: 'box', x: 0, z: -11.8, halfW: 4.1, halfD: 2.8 });
    this.landmarks.push({ x: 0, z: -11.8, label: '服務處', emoji: '🏛️', color: '#e87c6f' });

    const fountain = createTownFountain(0, 0);
    this.addBuilding(fountain);
    this.colliders.push({ type: 'circle', x: 0, z: 0, radius: 2.45 });
    this.landmarks.push({ x: 0, z: 0, label: '噴水池', emoji: '⛲', color: '#6ec2e8' });

    const noticeBoard = createNoticeBoard(5.8, -7.2);
    this.group.add(noticeBoard);
    this.colliders.push({ type: 'box', x: 5.8, z: -7.2, halfW: 1.15, halfD: 0.45 });

    // Plaza seating & signpost
    this.group.add(createBench(-6.4, 4.4, 0.55));
    this.colliders.push({ type: 'circle', x: -6.4, z: 4.4, radius: 0.95 });
    this.group.add(createBench(6.4, 4.4, -0.55));
    this.colliders.push({ type: 'circle', x: 6.4, z: 4.4, radius: 0.95 });
    this.group.add(createSignpost(-6.2, -5.8));
    this.colliders.push({ type: 'circle', x: -6.2, z: -5.8, radius: 0.35 });

    // =========================================================
    // 2. NORTH RESIDENTIAL DISTRICT (北區住宅：豬寶家 & 鄰居小屋)
    // =========================================================
    this.cottage = createCottage(0, -24.2);
    this.group.add(this.cottage.group);
    this.colliders.push({ type: 'box', x: 0, z: -24.2, halfW: 2.75, halfD: 2.35 });
    this.colliders.push({ type: 'circle', x: 2.85, z: -22.05, radius: 0.45 });
    this.colliders.push({ type: 'box', x: -3.4, z: -23.0, halfW: 0.72, halfD: 0.28 });
    this.colliders.push({ type: 'box', x: 3.6, z: -23.0, halfW: 0.72, halfD: 0.28 });
    this.landmarks.push({ x: 0, z: -24.2, label: '豬寶的家', emoji: '🏠', color: '#ff9ebc' });

    // Neighbor House West (Mint green roof)
    const neighborWest = createNeighborHouse(-14.5, -24.2, '#7fd6b8', '#62bd9e', 0x7ac8f8);
    this.addBuilding(neighborWest);
    this.colliders.push({ type: 'box', x: -14.5, z: -24.2, halfW: 2.45, halfD: 2.1 });
    this.landmarks.push({ x: -14.5, z: -24.2, label: '薄荷小屋', emoji: '🏡', color: '#7fd6b8' });

    // Neighbor House East (Butter yellow roof)
    const neighborEast = createNeighborHouse(14.5, -24.2, '#ffd972', '#f2be4c', 0xff9f68);
    this.addBuilding(neighborEast);
    this.colliders.push({ type: 'box', x: 14.5, z: -24.2, halfW: 2.45, halfD: 2.1 });
    this.landmarks.push({ x: 14.5, z: -24.2, label: '奶油小屋', emoji: '🏡', color: '#ffd972' });

    // =========================================================
    // 3. WEST SHOPPING & CAFÉ STREET (西區商店街：雜貨店 & 咖啡麵包屋)
    // =========================================================
    const generalStore = createGeneralStore(-24.5, -6.5);
    this.addBuilding(generalStore);
    this.colliders.push({ type: 'box', x: -24.5, z: -6.5, halfW: 3.35, halfD: 2.55 });
    this.landmarks.push({ x: -24.5, z: -6.5, label: '雜貨商店', emoji: '🏪', color: '#6ec6b0' });

    const bakeryCafe = createBakeryCafe(-25.5, 4.6);
    this.addBuilding(bakeryCafe);
    this.colliders.push({ type: 'box', x: -25.5, z: 4.6, halfW: 3.05, halfD: 2.25 });
    this.colliders.push({ type: 'circle', x: -27.35, z: 8.5, radius: 1.15 });
    this.landmarks.push({ x: -25.5, z: 4.6, label: '麵包咖啡屋', emoji: '🥐', color: '#ffa6be' });

    // =========================================================
    // 4. EAST CULTURAL & WINDMILL PARK (東區文化公園：博物館 & 旋轉風車)
    // =========================================================
    const museum = createMuseum(23.5, -7.2);
    this.addBuilding(museum);
    this.colliders.push({ type: 'box', x: 23.5, z: -7.2, halfW: 4.25, halfD: 3.05 });
    this.landmarks.push({ x: 23.5, z: -7.2, label: '博物館', emoji: '🦉', color: '#6ec3ba' });

    const windmill = createWindmill(30.5, 4.2);
    this.addBuilding(windmill);
    this.colliders.push({ type: 'circle', x: 30.5, z: 4.2, radius: 2.45 });
    this.landmarks.push({ x: 30.5, z: 4.2, label: '山丘風車', emoji: '🌾', color: '#f4908e' });

    // =========================================================
    // 5. SOUTH COAST & LIGHTHOUSE (南區海濱：燈塔 & 木棧道碼頭)
    // =========================================================
    const lighthouse = createLighthouse(30.5, 27.5);
    this.addBuilding(lighthouse);
    this.colliders.push({ type: 'circle', x: 30.5, z: 27.5, radius: 2.2 });
    this.landmarks.push({ x: 30.5, z: 27.5, label: '海濱燈塔', emoji: '🗼', color: '#ef6c69' });
    this.landmarks.push({ x: 0, z: 39.5, label: '南岸碼頭', emoji: '⚓', color: '#dda26d' });

    // Seaside promenade benches
    this.group.add(createBench(-7.5, 26.8, 0));
    this.colliders.push({ type: 'circle', x: -7.5, z: 26.8, radius: 0.95 });
    this.group.add(createBench(7.5, 26.8, 0));
    this.colliders.push({ type: 'circle', x: 7.5, z: 26.8, radius: 0.95 });

    // =========================================================
    // 6. 24 FRUIT TREES ACROSS TOWN ORCHARDS (大片果園與行道果樹)
    // =========================================================
    const treePlacements: [number, number, FruitKind, number][] = [
      // West Orchard (西側果園)
      [-34.5, -18.5, 'apple', 1.08],
      [-28.5, -21.5, 'orange', 1.0],
      [-34.5, -11.0, 'peach', 1.04],
      [-35.0, -2.0, 'apple', 0.98],
      [-34.5, 6.5, 'orange', 1.02],
      // North Forest Edge (北側林帶)
      [-22.5, -26.5, 'peach', 1.05],
      [-7.8, -26.8, 'apple', 0.96],
      [7.8, -26.8, 'orange', 0.98],
      [22.5, -26.5, 'peach', 1.06],
      // East Orchard & Museum Garden (東側果園與公園)
      [29.5, -21.5, 'apple', 1.04],
      [35.0, -15.5, 'orange', 1.0],
      [34.5, -6.5, 'peach', 1.05],
      [20.5, 5.2, 'apple', 0.96],
      [24.5, 8.8, 'orange', 1.0],
      // Central Avenue Accents (中央廣場周邊)
      [-10.5, -5.8, 'orange', 0.95],
      [10.5, -5.8, 'apple', 0.95],
      [-9.5, 7.6, 'peach', 0.98],
      [9.5, 6.2, 'apple', 0.98],
      // South Coastal Park (南岸河濱公園)
      [-29.0, 21.5, 'peach', 1.04],
      [-22.0, 26.5, 'apple', 1.0],
      [-19.5, 19.5, 'orange', 0.96],
      [19.5, 21.5, 'peach', 1.02],
      [24.0, 27.0, 'orange', 0.98],
      [-32.5, 27.5, 'apple', 1.0],
    ];

    for (const [tx, tz, kind, scale] of treePlacements) {
      const tree = new FruitTree(tx, tz, kind, scale);
      this.trees.push(tree);
      this.group.add(tree.group);
      this.colliders.push({ type: 'circle', x: tx, z: tz, radius: 0.65 * scale });
    }

    // =========================================================
    // 7. TOWN STREETLAMPS (全鎮路燈)
    // =========================================================
    const lampCoords: [number, number, number][] = [
      [-6.5, -3.2, 0],
      [6.5, -3.2, 0],
      [-6.5, 2.2, 0],
      [6.5, 2.2, 0],
      [-17.8, -1.8, 0],
      [17.8, -1.8, 0],
      [-11.2, -18.5, 0],
      [11.2, -18.5, 0],
      [-16.8, 22.8, 0],
      [16.8, 22.8, 0],
      [-2.5, 31.0, 0],
      [2.5, 31.0, 0],
      [1.45, 43.4, -0.06], // Pier end lantern!
    ];
    for (const [lx, lz, ly] of lampCoords) {
      const lamp = createStreetLamp(lx, lz, ly);
      this.streetLamps.push(lamp);
      this.group.add(lamp.group);
      this.colliders.push({ type: 'circle', x: lx, z: lz, radius: 0.34 });
    }

    // =========================================================
    // 8. ROCKS, FLOWERING BUSHES, FLOWER BEDS & BEACH STARFISH
    // =========================================================
    const rockCoords: [number, number, number][] = [
      [-36.5, -14.5, 1.1],
      [-28.5, -14.0, 0.9],
      [36.0, -10.5, 1.2],
      [35.5, 9.5, 0.95],
      [-35.0, 24.5, 1.05],
      [34.5, 21.5, 1.15],
      [-4.5, 29.0, 0.85],
    ];
    for (const [rx, rz, rs] of rockCoords) {
      this.group.add(createRock(rx, rz, rs));
      this.colliders.push({ type: 'circle', x: rx, z: rz, radius: 0.72 * rs });
    }

    const bushCoords: [number, number, boolean][] = [
      [-6.8, -11.8, true],
      [6.8, -11.8, true],
      [-5.6, -24.5, true],
      [5.8, -24.5, true],
      [-19.5, -6.8, true],
      [17.2, -7.2, true],
      [27.2, 4.5, false],
      [-19.5, 25.5, true],
      [20.5, 26.2, false],
      [-31.0, 1.0, true],
    ];
    for (const [bx, bz, berries] of bushCoords) {
      this.group.add(createBush(bx, bz, berries));
      this.colliders.push({ type: 'circle', x: bx, z: bz, radius: 0.72 });
    }

    const flowerSpecs: [number, number, number][] = [
      [-5.2, -9.2, 0xff85a1],
      [5.2, -9.2, 0xffdf6b],
      [-7.8, -1.2, 0xffffff],
      [7.8, -1.2, 0xff85a1],
      [-4.2, -21.2, 0xffdf6b],
      [4.4, -21.2, 0xff756b],
      [-18.2, -21.5, 0xff85a1],
      [18.2, -21.5, 0xffffff],
      [-21.2, -2.5, 0xffdf6b],
      [-21.8, 2.2, 0xff85a1],
      [19.5, -2.5, 0xff756b],
      [25.5, 1.8, 0xffdf6b],
      [27.5, 7.2, 0xff85a1],
      [-10.8, 23.2, 0xffffff],
      [-9.5, 24.5, 0xff85a1],
      [10.2, 23.5, 0xffdf6b],
      [11.5, 24.8, 0xff756b],
      [-25.5, 23.5, 0xffdf6b],
      [25.5, 24.5, 0xffffff],
      [-32.0, -5.5, 0xff85a1],
    ];
    for (const [fx, fz, color] of flowerSpecs) {
      const cluster = createFlowerCluster(fx, fz, color);
      this.flowers.push(cluster);
      this.group.add(cluster.group);
    }

    // Coastal beach starfish
    const starfishCoords: [number, number, number][] = [
      [-16.5, 34.5, 0xff8c69],
      [14.5, 34.8, 0xffb3c1],
      [36.5, 31.2, 0xffd166],
      [-38.5, 28.0, 0xff8c69],
      [43.5, 6.5, 0xffb3c1],
      [-43.2, -10.5, 0xffd166],
      [18.0, -34.2, 0xff8c69],
      [-21.0, -34.5, 0xffb3c1],
    ];
    for (const [sx, sz, col] of starfishCoords) {
      this.group.add(createStarfish(sx, sz, col));
    }
  }

  private addBuilding(building: AnimatedBuilding): void {
    this.animatedBuildings.push(building);
    this.group.add(building.group);
  }

  public getNearestInteraction(playerPos: THREE.Vector3): {
    type: 'fruit' | 'tree';
    target: FallenFruit | FruitTree;
    prompt: InteractionPrompt;
  } | null {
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

    let closestTree: FruitTree | null = null;
    let closestTreeDist = 2.8;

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
    const mat = createCurvedBasicMaterial({ color });
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(this.sparkleGeo, mat);
      mesh.position.copy(origin);
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 1.6 + Math.random() * 1.4;
      this.group.add(mesh);
      this.sparkles.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          2.2 + Math.random() * 1.6,
          Math.sin(angle) * speed
        ),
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

    for (const b of this.animatedBuildings) {
      b.update?.(dt, elapsed);
      b.setNightGlow?.(nightGlow);
      b.setSnowFactor?.(snowFactor);
    }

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
