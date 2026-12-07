import * as THREE from 'three';
import {
  addInkOutline,
  createCurvedBasicMaterial,
  createPlushTexture,
  createScallopRoofTexture,
  createToonMaterial,
} from '../core/IllustrationStyle';
import { FruitKind } from '../types';

export const FRUIT_META: Record<
  FruitKind,
  { nameZh: string; emoji: string; color: number; stemColor: number }
> = {
  apple: { nameZh: '蘋果', emoji: '🍎', color: 0xf4606c, stemColor: 0x6b4226 },
  orange: { nameZh: '橘子', emoji: '🍊', color: 0xffa842, stemColor: 0x5c8a3a },
  peach: { nameZh: '水蜜桃', emoji: '🍑', color: 0xffa6bd, stemColor: 0x7a4e32 },
};

export interface FallenFruit {
  kind: FruitKind;
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  settled: boolean;
  bobPhase: number;
  collected: boolean;
}

export function createFruitMesh(kind: FruitKind): THREE.Group {
  const meta = FRUIT_META[kind];
  const group = new THREE.Group();

  const bodyMat = createToonMaterial({ color: meta.color });
  const radius = kind === 'peach' ? 0.28 : 0.27;
  const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), bodyMat);
  body.scale.set(kind === 'peach' ? 1.06 : 1.0, kind === 'orange' ? 1.0 : 0.95, 1.0);
  body.castShadow = true;
  addInkOutline(body, 0.032);
  group.add(body);

  // Cute white hand-drawn shine dot
  const shine = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 6, 6),
    createCurvedBasicMaterial({ color: 0xfffdf8 })
  );
  shine.position.set(-0.09, 0.09, 0.21);
  group.add(shine);

  const leafMat = createToonMaterial({ color: 0x67cc5a });
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), leafMat);
  leaf.scale.set(1.4, 0.35, 0.85);
  leaf.position.set(0.09, 0.27, 0);
  leaf.rotation.z = -0.35;
  addInkOutline(leaf, 0.025);
  group.add(leaf);

  const stemMat = createToonMaterial({ color: meta.stemColor });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.13, 6), stemMat);
  stem.position.set(0, 0.26, 0);
  group.add(stem);

  return group;
}

const sharedFoliageTex = createPlushTexture('#ffffff', '#ffffff', '#e4ece0');

export class FruitTree {
  public readonly group = new THREE.Group();
  public readonly crownPivot = new THREE.Group();
  public readonly kind: FruitKind;
  public readonly position: THREE.Vector3;

  private readonly foliageMat: THREE.MeshToonMaterial;
  private readonly baseFoliageColor: THREE.Color;
  private readonly snowFoliageColor = new THREE.Color(0xf2f7fc);
  private readonly hangingFruits: THREE.Group[] = [];
  private readonly fruitSlots: THREE.Vector3[] = [
    new THREE.Vector3(-1.05, 2.38, 1.32),
    new THREE.Vector3(1.1, 2.48, 1.22),
    new THREE.Vector3(0.04, 3.22, 1.26),
  ];

  private wobbleAngle = 0;
  private wobbleVelocity = 0;
  private wobbleAxis = new THREE.Vector2(1, 0);
  private regrowTimer = 0;
  private hasFruit = true;

  constructor(x: number, z: number, kind: FruitKind, scale = 1.0) {
    this.kind = kind;
    this.position = new THREE.Vector3(x, 0, z);
    this.group.position.copy(this.position);
    this.group.scale.setScalar(scale);

    const trunkMat = createToonMaterial({ color: 0xb67a52 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 2.0, 10), trunkMat);
    trunk.position.y = 1.0;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    addInkOutline(trunk, 0.048);
    this.group.add(trunk);

    const rootMat = createToonMaterial({ color: 0xa26945 });
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.28, 10), rootMat);
    root.position.y = 0.14;
    addInkOutline(root, 0.042);
    this.group.add(root);

    this.crownPivot.position.y = 1.75;
    this.group.add(this.crownPivot);

    const greens = [0x6fc965, 0x7ad46e, 0x62be5b];
    this.baseFoliageColor = new THREE.Color(
      greens[Math.abs(Math.round(x * 7 + z * 3)) % greens.length]
    );
    this.foliageMat = createToonMaterial({
      color: this.baseFoliageColor.clone(),
      map: sharedFoliageTex,
    });

    const puffs: [number, number, number, number][] = [
      [0, 1.35, 0, 1.35],
      [-0.78, 0.82, 0.48, 0.98],
      [0.82, 0.88, 0.36, 0.96],
      [0.05, 0.78, -0.78, 1.02],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(pr, 14, 12), this.foliageMat);
      puff.position.set(px, py, pz);
      puff.scale.y = 0.92;
      puff.castShadow = true;
      puff.receiveShadow = true;
      addInkOutline(puff, 0.058);
      this.crownPivot.add(puff);
    }

    this.spawnHangingFruits();
  }

  private spawnHangingFruits(): void {
    this.clearHangingFruits();
    for (const slot of this.fruitSlots) {
      const fruit = createFruitMesh(this.kind);
      fruit.position.copy(slot).sub(new THREE.Vector3(0, 1.75, 0));
      this.crownPivot.add(fruit);
      this.hangingFruits.push(fruit);
    }
    this.hasFruit = true;
    this.regrowTimer = 0;
  }

  private clearHangingFruits(): void {
    for (const f of this.hangingFruits) {
      this.crownPivot.remove(f);
    }
    this.hangingFruits.length = 0;
  }

  public hasHangingFruits(): boolean {
    return this.hasFruit && this.hangingFruits.length > 0;
  }

  public shake(fromPos: THREE.Vector3): FallenFruit[] {
    const dirX = this.position.x - fromPos.x;
    const dirZ = this.position.z - fromPos.z;
    const len = Math.hypot(dirX, dirZ) || 1;
    this.wobbleAxis.set(dirX / len, dirZ / len);
    this.wobbleVelocity = 6.2;

    if (!this.hasFruit || this.hangingFruits.length === 0) {
      return [];
    }

    const dropped: FallenFruit[] = [];
    const baseAngles = [0.2, 2.3, 4.4];
    for (let i = 0; i < this.hangingFruits.length; i++) {
      const worldPos = new THREE.Vector3();
      this.hangingFruits[i].getWorldPosition(worldPos);

      const angle = baseAngles[i % baseAngles.length] + (Math.random() - 0.5) * 0.6;
      const speed = 1.9 + Math.random() * 0.9;
      const mesh = createFruitMesh(this.kind);
      mesh.position.copy(worldPos);

      dropped.push({
        kind: this.kind,
        mesh,
        position: worldPos.clone(),
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          3.2 + Math.random() * 1.1,
          Math.sin(angle) * speed
        ),
        settled: false,
        bobPhase: Math.random() * Math.PI * 2,
        collected: false,
      });
    }

    this.clearHangingFruits();
    this.hasFruit = false;
    this.regrowTimer = 22;
    return dropped;
  }

  public update(dt: number, snowFactor: number): void {
    if (Math.abs(this.wobbleAngle) > 0.0005 || Math.abs(this.wobbleVelocity) > 0.0005) {
      const stiffness = 140;
      const damping = 9.5;
      const accel = -stiffness * this.wobbleAngle - damping * this.wobbleVelocity;
      this.wobbleVelocity += accel * dt;
      this.wobbleAngle += this.wobbleVelocity * dt;

      this.crownPivot.rotation.z = -this.wobbleAxis.x * this.wobbleAngle;
      this.crownPivot.rotation.x = this.wobbleAxis.y * this.wobbleAngle;
    } else {
      this.crownPivot.rotation.set(0, 0, 0);
    }

    if (!this.hasFruit && this.regrowTimer > 0) {
      this.regrowTimer -= dt;
      if (this.regrowTimer <= 0) {
        this.spawnHangingFruits();
        this.wobbleVelocity = 2.0;
      }
    }

    this.foliageMat.color
      .copy(this.baseFoliageColor)
      .lerp(this.snowFoliageColor, snowFactor * 0.65);
  }
}

export interface CozyCottage {
  group: THREE.Group;
  chimneyTop: THREE.Vector3;
  setNightGlow: (factor: number) => void;
  setSnowFactor: (factor: number) => void;
}

export function createCottage(x: number, z: number): CozyCottage {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // Cream stone foundation
  const foundationMat = createToonMaterial({ color: 0xe6d9c7 });
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 4.3), foundationMat);
  foundation.position.y = 0.22;
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  addInkOutline(foundation, 0.05);
  group.add(foundation);

  // Warm storybook buttercream walls
  const wallMat = createToonMaterial({ color: 0xfff8eb });
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.7, 3.9), wallMat);
  walls.position.y = 1.75;
  walls.castShadow = true;
  walls.receiveShadow = true;
  addInkOutline(walls, 0.055);
  group.add(walls);

  // Scalloped peach-coral roof (harmonizes with Zhubao's peach palette!)
  const baseRoofColor = new THREE.Color(0xffffff);
  const snowRoofColor = new THREE.Color(0xf6f9ff);
  const roofMat = createToonMaterial({
    map: createScallopRoofTexture(),
    color: baseRoofColor.clone(),
  });

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.98, 0);
  roofShape.lineTo(0, 2.18);
  roofShape.lineTo(2.98, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 4.65,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -2.325);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.0;
  roof.castShadow = true;
  roof.receiveShadow = true;
  addInkOutline(roof, 0.062);
  group.add(roof);

  // Cute peach brick chimney
  const chimneyMat = createToonMaterial({ color: 0xe58c79 });
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, 0.7), chimneyMat);
  chimney.position.set(1.45, 4.4, -0.75);
  chimney.castShadow = true;
  addInkOutline(chimney, 0.045);
  group.add(chimney);

  const chimneyRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.22, 0.88),
    createToonMaterial({ color: 0xfff4e4 })
  );
  chimneyRim.position.set(1.45, 5.3, -0.75);
  addInkOutline(chimneyRim, 0.04);
  group.add(chimneyRim);

  // Rounded wooden door + cute pig-pink wreath badge
  const doorMat = createToonMaterial({ color: 0xb2734b });
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.78, 0.16), doorMat);
  door.position.set(0, 1.32, 1.98);
  addInkOutline(door, 0.036);
  group.add(door);

  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    createToonMaterial({ color: 0xffd166 })
  );
  knob.position.set(0.32, 1.28, 2.08);
  addInkOutline(knob, 0.02);
  group.add(knob);

  // Cute pink floral wreath on front door
  const wreath = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.065, 8, 16),
    createToonMaterial({ color: 0xffa6be })
  );
  wreath.position.set(0, 1.68, 2.08);
  addInkOutline(wreath, 0.022);
  group.add(wreath);

  const porchStep = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.22, 0.85), foundationMat);
  porchStep.position.set(0, 0.11, 2.35);
  porchStep.receiveShadow = true;
  addInkOutline(porchStep, 0.035);
  group.add(porchStep);

  // Glowing storybook windows
  const windowGlassMat = createToonMaterial({
    color: 0xb4e3f8,
    emissive: new THREE.Color(0xffd075),
    emissiveIntensity: 0.0,
  });
  const frameMat = createToonMaterial({ color: 0x915b38 });

  const addWindow = (wx: number, wy: number, wz: number, rotY = 0) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, wy, wz);
    winGroup.rotation.y = rotY;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.98, 0.14), frameMat);
    addInkOutline(frame, 0.03);
    winGroup.add(frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.16), windowGlassMat);
    winGroup.add(glass);

    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.78, 0.18), frameMat);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.07, 0.18), frameMat);
    winGroup.add(barV, barH);
    group.add(winGroup);
  };

  addWindow(-1.45, 1.75, 1.97);
  addWindow(1.45, 1.75, 1.97);
  addWindow(-2.42, 1.75, 0, Math.PI / 2);
  addWindow(2.42, 1.75, 0, Math.PI / 2);

  const porchLight = new THREE.PointLight(0xffc36e, 0, 12, 1.7);
  porchLight.position.set(0, 2.5, 2.7);
  group.add(porchLight);

  // Cute pink mailbox
  const mailboxGroup = new THREE.Group();
  mailboxGroup.position.set(2.85, 0, 2.15);
  const mbPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.0, 8), frameMat);
  mbPost.position.y = 0.5;
  mbPost.castShadow = true;
  addInkOutline(mbPost, 0.028);
  const mbBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.34, 0.62),
    createToonMaterial({ color: 0xff9ebc })
  );
  mbBox.position.y = 1.05;
  mbBox.castShadow = true;
  addInkOutline(mbBox, 0.032);
  mailboxGroup.add(mbPost, mbBox);
  group.add(mailboxGroup);

  // White storybook picket fence
  const fenceMat = createToonMaterial({ color: 0xfffaf2 });
  const buildFenceSegment = (fx: number, fz: number) => {
    const seg = new THREE.Group();
    seg.position.set(fx, 0, fz);
    for (let i = -1; i <= 1; i++) {
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.75, 0.09), fenceMat);
      picket.position.set(i * 0.42, 0.37, 0);
      picket.castShadow = true;
      addInkOutline(picket, 0.028);
      seg.add(picket);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.07), fenceMat);
    rail.position.y = 0.48;
    addInkOutline(rail, 0.025);
    seg.add(rail);
    group.add(seg);
  };
  buildFenceSegment(-3.4, 1.2);
  buildFenceSegment(3.6, 1.2);

  return {
    group,
    chimneyTop: new THREE.Vector3(x + 1.45, 5.45, z - 0.75),
    setNightGlow(factor: number) {
      windowGlassMat.emissiveIntensity = factor * 2.0;
      porchLight.intensity = factor * 2.8;
    },
    setSnowFactor(factor: number) {
      roofMat.color.copy(baseRoofColor).lerp(snowRoofColor, factor * 0.72);
    },
  };
}

export interface StreetLamp {
  group: THREE.Group;
  setNightGlow: (factor: number) => void;
}

export function createStreetLamp(x: number, z: number, y = 0): StreetLamp {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const ironMat = createToonMaterial({ color: 0x5c4a3d });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.35, 8), ironMat);
  base.position.y = 0.175;
  base.castShadow = true;
  addInkOutline(base, 0.03);
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.1, 8), ironMat);
  pole.position.y = 1.7;
  pole.castShadow = true;
  addInkOutline(pole, 0.028);
  group.add(pole);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.26, 6), ironMat);
  cap.position.y = 3.58;
  addInkOutline(cap, 0.03);
  group.add(cap);

  const bulbMat = createToonMaterial({
    color: 0xfff8de,
    emissive: new THREE.Color(0xffd275),
    emissiveIntensity: 0.18,
  });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.42, 6), bulbMat);
  lantern.position.y = 3.26;
  addInkOutline(lantern, 0.025);
  group.add(lantern);

  const light = new THREE.PointLight(0xffcb74, 0, 13, 1.6);
  light.position.set(0, 3.2, 0);
  group.add(light);

  return {
    group,
    setNightGlow(factor: number) {
      bulbMat.emissiveIntensity = 0.18 + factor * 2.4;
      light.intensity = factor * 3.0;
    },
  };
}

export interface FlowerCluster {
  group: THREE.Group;
  phase: number;
}

export function createFlowerCluster(x: number, z: number, petalColor: number): FlowerCluster {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const stemMat = createToonMaterial({ color: 0x62be58 });
  const petalMat = createToonMaterial({ color: petalColor });
  const centerMat = createToonMaterial({ color: 0xffe478 });

  const offsets: [number, number, number][] = [
    [0, 0, 1.0],
    [-0.28, 0.22, 0.85],
    [0.26, 0.18, 0.9],
    [0.08, -0.26, 0.82],
  ];

  for (const [ox, oz, s] of offsets) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.34 * s, 5), stemMat);
    stem.position.set(ox, 0.17 * s, oz);
    group.add(stem);

    const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 * s, 0), petalMat);
    blossom.position.set(ox, 0.36 * s, oz);
    blossom.scale.y = 0.72;
    addInkOutline(blossom, 0.024);
    group.add(blossom);

    const center = new THREE.Mesh(new THREE.SphereGeometry(0.058 * s, 6, 6), centerMat);
    center.position.set(ox, 0.42 * s, oz);
    group.add(center);
  }

  return { group, phase: x * 0.7 + z * 0.5 };
}

export function createRock(x: number, z: number, scale = 1.0): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(0.65 * scale, 1);
  const mat = createToonMaterial({ color: 0xbac0c4 });
  const rock = new THREE.Mesh(geo, mat);
  rock.position.set(x, 0.32 * scale, z);
  rock.scale.set(1.2, 0.72, 1.05);
  rock.rotation.y = x * 1.3;
  rock.castShadow = true;
  rock.receiveShadow = true;
  addInkOutline(rock, 0.045);
  return rock;
}

export function createBush(x: number, z: number, hasBerries = false): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const mat = createToonMaterial({ color: 0x62ba5e, map: sharedFoliageTex });
  const main = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), mat);
  main.position.y = 0.48;
  main.scale.set(1.15, 0.86, 1.05);
  main.castShadow = true;
  main.receiveShadow = true;
  addInkOutline(main, 0.045);
  group.add(main);

  const side = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mat);
  side.position.set(0.44, 0.34, 0.16);
  side.castShadow = true;
  addInkOutline(side, 0.04);
  group.add(side);

  if (hasBerries) {
    const berryMat = createToonMaterial({ color: 0xff96b3 });
    const spots: [number, number, number][] = [
      [-0.25, 0.65, 0.56],
      [0.18, 0.78, 0.48],
      [0.45, 0.52, 0.48],
    ];
    for (const [bx, by, bz] of spots) {
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), berryMat);
      berry.position.set(bx, by, bz);
      addInkOutline(berry, 0.02);
      group.add(berry);
    }
  }

  return group;
}

export function createBench(x: number, z: number, rotY = 0): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const woodMat = createToonMaterial({ color: 0xd99b62 });
  const legMat = createToonMaterial({ color: 0x7c5335 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.15, 0.65), woodMat);
  seat.position.y = 0.52;
  seat.castShadow = true;
  seat.receiveShadow = true;
  addInkOutline(seat, 0.036);
  group.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.5, 0.12), woodMat);
  back.position.set(0, 0.92, -0.28);
  back.rotation.x = -0.14;
  back.castShadow = true;
  addInkOutline(back, 0.036);
  group.add(back);

  const legGeo = new THREE.BoxGeometry(0.14, 0.52, 0.58);
  for (const lx of [-0.75, 0.75]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 0.26, 0);
    leg.castShadow = true;
    addInkOutline(leg, 0.032);
    group.add(leg);
  }

  return group;
}

export function createSignpost(x: number, z: number): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = 0.25;

  const postMat = createToonMaterial({ color: 0xa66f46 });
  const boardMat = createToonMaterial({ color: 0xf7dca9 });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 8), postMat);
  post.position.y = 0.75;
  post.castShadow = true;
  addInkOutline(post, 0.032);
  group.add(post);

  const board = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.58, 0.13), boardMat);
  board.position.y = 1.28;
  board.castShadow = true;
  addInkOutline(board, 0.038);
  group.add(board);

  return group;
}

export function createStarfish(x: number, z: number, color: number): THREE.Mesh {
  const shape = new THREE.Shape();
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 0.3 : 0.13;
    const angle = (i * Math.PI) / points;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, createToonMaterial({ color }));
  mesh.position.set(x, -0.21, z);
  mesh.rotation.y = x * 2.1;
  addInkOutline(mesh, 0.025);
  return mesh;
}
