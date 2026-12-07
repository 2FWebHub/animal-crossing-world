import * as THREE from 'three';
import {
  addInkOutline,
  createCurvedBasicMaterial,
  createFloralShortsTexture,
  createPlushTexture,
  createToonMaterial,
  INK_COLOR,
} from '../core/IllustrationStyle';
import { WeatherType, WorldCollider } from '../types';
import { IslandTerrain } from '../world/IslandTerrain';

interface DustPuff {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  vy: number;
}

function createRoundedSquareFrame(
  width: number,
  height: number,
  radius: number,
  border: number,
  depth: number
): THREE.ExtrudeGeometry {
  const makeRoundedPath = (w: number, h: number, r: number) => {
    const hw = w / 2;
    const hh = h / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-hw + r, -hh);
    shape.lineTo(hw - r, -hh);
    shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
    shape.lineTo(hw, hh - r);
    shape.quadraticCurveTo(hw, hh, hw - r, hh);
    shape.lineTo(-hw + r, hh);
    shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
    shape.lineTo(-hw, -hh + r);
    shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return shape;
  };

  const outer = makeRoundedPath(width, height, radius);
  const inner = makeRoundedPath(
    width - border * 2,
    height - border * 2,
    Math.max(0.01, radius - border * 0.7)
  );
  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export class Player {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3(0, 0, 4.4);
  public readonly radius = 0.48;

  private readonly bodyRig = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly scarfTailLeft = new THREE.Group();
  private readonly scarfTailRight = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly umbrellaGroup = new THREE.Group();

  // Floating 3D LINE sticker bubble above Zhubao's head
  private readonly textureLoader = new THREE.TextureLoader();
  private readonly stickerCache = new Map<string, THREE.Texture>();
  private readonly stickerSprite: THREE.Sprite;
  private readonly stickerMat: THREE.SpriteMaterial;
  private stickerTimer = 0;
  private stickerElapsed = 0;

  private readonly dustContainer = new THREE.Group();
  private readonly dustPuffs: DustPuff[] = [];
  private readonly dustGeo = new THREE.SphereGeometry(0.15, 7, 6);
  private dustTimer = 0;

  private facingAngle = 0;
  private walkCycle = 0;
  private hopOffset = 0;
  private hopVelocity = 0;
  private umbrellaOpen = 0;

  constructor(scene: THREE.Scene) {
    this.group.position.copy(this.position);
    this.group.add(this.bodyRig);
    this.buildZhubaoMesh();

    // Sticker bubble sprite hovering above Zhubao
    this.stickerMat = new THREE.SpriteMaterial({
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
    });
    this.stickerSprite = new THREE.Sprite(this.stickerMat);
    this.stickerSprite.position.set(0, 2.95, 0);
    this.stickerSprite.scale.set(0.01, 0.01, 1);
    this.stickerSprite.visible = false;
    this.stickerSprite.renderOrder = 20;
    this.group.add(this.stickerSprite);

    scene.add(this.group);
    scene.add(this.dustContainer);
  }

  private buildZhubaoMesh(): void {
    const plushTex = createPlushTexture('#ffc4af', '#ffe3d6', '#eda48c');
    const hoodieMat = createToonMaterial({ color: 0xffffff, map: plushTex });
    const skinMat = createToonMaterial({ color: 0xffe2d4 });
    const snoutMat = createToonMaterial({ color: 0xf9b5a6 });
    const wingMat = createToonMaterial({ color: 0xf78fa0 });
    const glassesMat = createToonMaterial({ color: 0xf78bb2 });
    const teeMat = createToonMaterial({ color: 0xfff5f8 });
    const shortsMat = createToonMaterial({ color: 0xffffff, map: createFloralShortsTexture() });
    const hairMat = createToonMaterial({ color: 0x5c3723 });
    const blushMat = createToonMaterial({ color: 0xff98a8 });
    const eyeMat = createCurvedBasicMaterial({ color: INK_COLOR });
    const catchlightMat = createCurvedBasicMaterial({ color: 0xffffff });

    // 1. Torso: Loose pastel white T-shirt
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.56, 14), teeMat);
    torso.position.y = 0.66;
    torso.castShadow = true;
    addInkOutline(torso, 0.036);
    this.bodyRig.add(torso);

    // 2. Iconic White Floral Pajama Shorts (from 05.png!)
    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.37, 0.25, 14), shortsMat);
    shorts.position.y = 0.36;
    shorts.castShadow = true;
    addInkOutline(shorts, 0.035);
    this.bodyRig.add(shorts);

    // 3. Fluffy Peach Scarf Collar & Hanging Tails
    const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.12, 10, 20), hoodieMat);
    scarfCollar.rotation.x = Math.PI / 2;
    scarfCollar.position.set(0, 0.96, 0.02);
    scarfCollar.castShadow = true;
    addInkOutline(scarfCollar, 0.032);
    this.bodyRig.add(scarfCollar);

    const buildScarfTail = (pivot: THREE.Group, xPos: number, len: number, zRot: number) => {
      pivot.position.set(xPos, 0.92, 0.33);
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, len, 6, 10), hoodieMat);
      tail.scale.set(1.05, 1.0, 0.52);
      tail.position.y = -len * 0.55;
      tail.rotation.z = zRot;
      tail.castShadow = true;
      addInkOutline(tail, 0.028);
      pivot.add(tail);
      this.bodyRig.add(pivot);
    };
    buildScarfTail(this.scarfTailLeft, -0.14, 0.42, 0.08);
    buildScarfTail(this.scarfTailRight, 0.14, 0.38, -0.08);

    // Dark brown hair lock peeking under the scarf
    const chestHair = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 8), hairMat);
    chestHair.rotation.x = Math.PI;
    chestHair.position.set(0, 0.72, 0.3);
    this.bodyRig.add(chestHair);

    // 4. Oversized Chibi Head + Fluffy Pig Hoodie
    this.headGroup.position.set(0, 1.44, 0);
    this.bodyRig.add(this.headGroup);

    // Outer plush peach pig hood dome
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.57, 20, 18), hoodieMat);
    hood.scale.set(1.06, 0.98, 1.0);
    hood.castShadow = true;
    addInkOutline(hood, 0.044);
    this.headGroup.add(hood);

    // Inner warm face peeking out the front (+Z)
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 16), skinMat);
    face.scale.set(1.0, 0.94, 0.85);
    face.position.set(0, -0.02, 0.2);
    this.headGroup.add(face);

    // Dark brown side hair framing the face inside the hood
    const hairHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.038, 8, 22),
      hairMat
    );
    hairHalo.position.set(0, -0.02, 0.36);
    hairHalo.scale.set(1.02, 0.94, 0.45);
    this.headGroup.add(hairHalo);

    // Round plush pig ears on top-left and top-right of hood
    const earGeo = new THREE.SphereGeometry(0.17, 12, 10);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, hoodieMat);
      ear.position.set(side * 0.44, 0.43, 0.05);
      ear.scale.set(1.05, 0.95, 0.75);
      ear.castShadow = true;
      addInkOutline(ear, 0.036);
      this.headGroup.add(ear);
    }

    // Top plush ridge puff on hood
    const hoodCrestPuff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), hoodieMat);
    hoodCrestPuff.position.set(0.16, 0.54, 0.06);
    hoodCrestPuff.scale.set(1.2, 0.85, 0.85);
    addInkOutline(hoodCrestPuff, 0.034);
    this.headGroup.add(hoodCrestPuff);

    // Signature coral-pink little wing / comb on top-left of hood!
    const wingGroup = new THREE.Group();
    wingGroup.position.set(-0.14, 0.66, 0.08);
    wingGroup.rotation.z = 0.36;
    const wingMain = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 6, 8), wingMat);
    wingMain.position.y = 0.1;
    wingMain.castShadow = true;
    addInkOutline(wingMain, 0.032);
    const wingSub = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.12, 6, 8), wingMat);
    wingSub.position.set(-0.08, 0.02, 0);
    wingSub.rotation.z = 0.55;
    addInkOutline(wingSub, 0.028);
    wingGroup.add(wingMain, wingSub);
    this.headGroup.add(wingGroup);

    // Big glossy dark brown eyes + white catchlights
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), eyeMat);
      eye.scale.set(0.92, 1.18, 0.6);
      eye.position.set(side * 0.185, 0.02, 0.555);
      this.headGroup.add(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), catchlightMat);
      glint.position.set(side * 0.162, 0.06, 0.598);
      this.headGroup.add(glint);

      // Cute pink rosy blush cheeks
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), blushMat);
      blush.scale.set(1.35, 0.62, 0.25);
      blush.position.set(side * 0.29, -0.12, 0.515);
      this.headGroup.add(blush);
    }

    // Iconic round pink pig snout + 2 nostrils!
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), snoutMat);
    snout.scale.set(1.22, 0.92, 0.68);
    snout.position.set(0, -0.075, 0.605);
    addInkOutline(snout, 0.026);
    this.headGroup.add(snout);

    for (const side of [-1, 1]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeMat);
      nostril.scale.set(0.85, 1.35, 0.5);
      nostril.position.set(side * 0.048, -0.072, 0.688);
      this.headGroup.add(nostril);
    }

    // Signature Oversized Pink Square Glasses!
    const glassesGroup = new THREE.Group();
    glassesGroup.position.set(0, 0.02, 0.615);
    const frameGeo = createRoundedSquareFrame(0.36, 0.31, 0.075, 0.045, 0.036);
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(frameGeo, glassesMat);
      rim.position.set(side * 0.205, 0, 0);
      addInkOutline(rim, 0.016);
      glassesGroup.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.045, 0.036), glassesMat);
    bridge.position.set(0, 0.055, 0);
    addInkOutline(bridge, 0.014);
    glassesGroup.add(bridge);
    this.headGroup.add(glassesGroup);

    // 5. Cute Plump Arms (white short sleeves + peach hands)
    const buildArm = (armPivot: THREE.Group, xOffset: number) => {
      armPivot.position.set(xOffset, 0.84, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.22, 10), teeMat);
      sleeve.position.y = -0.09;
      sleeve.castShadow = true;
      addInkOutline(sleeve, 0.026);

      const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.14, 6, 8), skinMat);
      hand.position.y = -0.24;
      hand.castShadow = true;
      addInkOutline(hand, 0.028);

      armPivot.add(sleeve, hand);
      this.bodyRig.add(armPivot);
    };
    buildArm(this.leftArm, -0.4);
    buildArm(this.rightArm, 0.4);

    // 6. Cute Plump Stubby Pink Legs/Feet (matching 05.png!)
    const buildLeg = (legPivot: THREE.Group, xOffset: number) => {
      legPivot.position.set(xOffset, 0.3, 0);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.14, 6, 8), skinMat);
      leg.position.y = -0.14;
      leg.castShadow = true;
      addInkOutline(leg, 0.03);

      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), snoutMat);
      foot.scale.set(0.95, 0.72, 1.32);
      foot.position.set(0, -0.24, 0.05);
      foot.castShadow = true;
      addInkOutline(foot, 0.028);

      legPivot.add(leg, foot);
      this.bodyRig.add(legPivot);
    };
    buildLeg(this.leftLeg, -0.17);
    buildLeg(this.rightLeg, 0.17);

    // 7. Cute Storybook Peach-Pink Rain Umbrella
    this.umbrellaGroup.position.set(0.04, -0.26, 0.08);
    this.umbrellaGroup.rotation.x = 0.95;
    this.umbrellaGroup.scale.setScalar(0.001);

    const handleMat = createToonMaterial({ color: 0xa66f46 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.32, 8), handleMat);
    shaft.position.y = 0.66;
    addInkOutline(shaft, 0.015);
    this.umbrellaGroup.add(shaft);

    const canopyMat = createToonMaterial({
      color: 0xffa8c2,
      side: THREE.DoubleSide,
    });
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.44, 10, 1, true), canopyMat);
    canopy.position.y = 1.24;
    canopy.castShadow = true;
    addInkOutline(canopy, 0.036);
    this.umbrellaGroup.add(canopy);

    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 6),
      createToonMaterial({ color: 0xffe478 })
    );
    tip.position.y = 1.48;
    addInkOutline(tip, 0.022);
    this.umbrellaGroup.add(tip);

    this.rightArm.add(this.umbrellaGroup);
  }

  /**
   * Pops up a real Zhubao LINE sticker right above her head with an elastic spring pop!
   */
  public showSticker(fileName: string, duration = 2.6): void {
    const url = `./stickers/${fileName}`;
    let tex = this.stickerCache.get(url);
    if (!tex) {
      tex = this.textureLoader.load(url, (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        const img = loaded.image as HTMLImageElement | undefined;
        if (img && img.width && img.height) {
          const aspect = img.width / img.height;
          this.stickerSprite.userData.aspect = aspect;
        }
      });
      tex.colorSpace = THREE.SRGBColorSpace;
      this.stickerCache.set(url, tex);
    }

    this.stickerMat.map = tex;
    this.stickerMat.needsUpdate = true;
    this.stickerTimer = duration;
    this.stickerElapsed = 0;
    this.stickerSprite.visible = true;
  }

  public getFacingAngle(): number {
    return this.facingAngle;
  }

  public triggerHop(): void {
    if (this.hopOffset <= 0.02) {
      this.hopVelocity = 4.9;
    }
  }

  private resolveCollisions(
    x: number,
    z: number,
    colliders: WorldCollider[]
  ): { x: number; z: number } {
    let rx = x;
    let rz = z;

    for (const c of colliders) {
      if (c.type === 'circle') {
        const dx = rx - c.x;
        const dz = rz - c.z;
        const minDist = this.radius + c.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const overlap = minDist - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        }
      } else {
        const closestX = THREE.MathUtils.clamp(rx, c.x - c.halfW, c.x + c.halfW);
        const closestZ = THREE.MathUtils.clamp(rz, c.z - c.halfD, c.z + c.halfD);
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < this.radius * this.radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = this.radius - dist;
            rx += (dx / dist) * overlap;
            rz += (dz / dist) * overlap;
          } else {
            const penX = c.halfW - Math.abs(rx - c.x);
            const penZ = c.halfD - Math.abs(rz - c.z);
            if (penX < penZ) {
              rx = c.x + Math.sign(rx - c.x || 1) * (c.halfW + this.radius);
            } else {
              rz = c.z + Math.sign(rz - c.z || 1) * (c.halfD + this.radius);
            }
          }
        }
      }
    }

    return { x: rx, z: rz };
  }

  private spawnDustPuff(): void {
    const mat = createCurvedBasicMaterial({
      color: 0xfff8eb,
      transparent: true,
      opacity: 0.78,
    });
    const puff = new THREE.Mesh(this.dustGeo, mat);
    puff.position.set(
      this.position.x + (Math.random() - 0.5) * 0.28,
      this.position.y + 0.16,
      this.position.z + (Math.random() - 0.5) * 0.28
    );
    puff.scale.setScalar(0.65);
    this.dustContainer.add(puff);
    this.dustPuffs.push({
      mesh: puff,
      age: 0,
      maxAge: 0.42,
      vy: 0.48 + Math.random() * 0.25,
    });
  }

  private updateDust(dt: number): void {
    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const p = this.dustPuffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.dustContainer.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.dustPuffs.splice(i, 1);
        continue;
      }
      const progress = p.age / p.maxAge;
      p.mesh.position.y += p.vy * dt;
      p.mesh.scale.setScalar(0.65 + progress * 1.15);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.72;
    }
  }

  private updateStickerBubble(dt: number, elapsed: number): void {
    if (this.stickerTimer <= 0) {
      this.stickerSprite.visible = false;
      return;
    }

    this.stickerTimer -= dt;
    this.stickerElapsed += dt;

    // Pop-in elastic bounce + gentle fade-out
    const popT = Math.min(1, this.stickerElapsed / 0.28);
    const elastic =
      popT < 1
        ? 1 + Math.sin(popT * Math.PI * 1.5) * (1 - popT) * 0.35
        : 1;
    const fadeOut = this.stickerTimer < 0.35 ? Math.max(0, this.stickerTimer / 0.35) : 1;

    const aspect = (this.stickerSprite.userData.aspect as number | undefined) || 1.12;
    const baseHeight = 2.05 * elastic * (0.85 + 0.15 * fadeOut);
    this.stickerSprite.scale.set(baseHeight * aspect, baseHeight, 1);
    this.stickerSprite.position.set(
      0,
      3.45 + this.umbrellaOpen * 0.45 + Math.sin(elapsed * 4.2) * 0.08 + (1 - fadeOut) * 0.25,
      0
    );
    this.stickerMat.opacity = Math.min(1, popT * 2.5) * fadeOut;

    if (this.stickerTimer <= 0) {
      this.stickerSprite.visible = false;
    }
  }

  public update(
    dt: number,
    elapsed: number,
    moveX: number,
    moveZ: number,
    running: boolean,
    weather: WeatherType,
    terrain: IslandTerrain,
    colliders: WorldCollider[]
  ): void {
    const isMoving = Math.abs(moveX) > 0.01 || Math.abs(moveZ) > 0.01;
    const speed = running ? 10.2 : 5.8;

    if (isMoving) {
      const nextX = this.position.x + moveX * speed * dt;
      const nextZ = this.position.z + moveZ * speed * dt;

      let candX = this.position.x;
      let candZ = this.position.z;
      if (terrain.isWalkable(nextX, this.position.z)) candX = nextX;
      if (terrain.isWalkable(candX, nextZ)) candZ = nextZ;

      const resolved = this.resolveCollisions(candX, candZ, colliders);
      if (terrain.isWalkable(resolved.x, resolved.z)) {
        this.position.x = resolved.x;
        this.position.z = resolved.z;
      }

      const targetAngle = Math.atan2(moveX, moveZ);
      let angleDiff = targetAngle - this.facingAngle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      this.facingAngle += angleDiff * Math.min(1, dt * 13);

      const cycleSpeed = running ? 14.5 : 9.8;
      this.walkCycle += dt * cycleSpeed;

      if (running) {
        this.dustTimer += dt;
        if (this.dustTimer >= 0.13) {
          this.dustTimer = 0;
          this.spawnDustPuff();
        }
      }
    } else {
      this.walkCycle = THREE.MathUtils.lerp(
        this.walkCycle,
        Math.round(this.walkCycle / Math.PI) * Math.PI,
        dt * 8
      );
    }

    const targetY = terrain.getSurfaceY(this.position.x, this.position.z);
    this.position.y = THREE.MathUtils.lerp(this.position.y, targetY, Math.min(1, dt * 16));

    if (this.hopOffset > 0 || this.hopVelocity > 0) {
      this.hopVelocity -= 18 * dt;
      this.hopOffset += this.hopVelocity * dt;
      if (this.hopOffset <= 0) {
        this.hopOffset = 0;
        this.hopVelocity = 0;
      }
    }

    this.group.position.copy(this.position);
    this.group.rotation.y = this.facingAngle;

    // Umbrella smoothly opens when raining
    const targetUmbrella = weather === 'rain' ? 1 : 0;
    this.umbrellaOpen = THREE.MathUtils.lerp(this.umbrellaOpen, targetUmbrella, Math.min(1, dt * 7));
    this.umbrellaGroup.scale.setScalar(Math.max(0.001, this.umbrellaOpen));
    this.umbrellaGroup.visible = this.umbrellaOpen > 0.02;

    const swing = isMoving ? Math.sin(this.walkCycle) * (running ? 0.72 : 0.48) : 0;
    const bounce = isMoving
      ? Math.abs(Math.sin(this.walkCycle)) * (running ? 0.15 : 0.09)
      : Math.sin(elapsed * 2.6) * 0.022;

    this.bodyRig.position.y = bounce + this.hopOffset;
    this.headGroup.rotation.z = isMoving
      ? Math.sin(this.walkCycle) * 0.075
      : Math.sin(elapsed * 1.5) * 0.03;

    // Cute fluttering scarf tails when running/walking!
    const scarfFlutter = isMoving ? (running ? -0.58 : -0.25) : -0.05;
    this.scarfTailLeft.rotation.x = THREE.MathUtils.lerp(
      this.scarfTailLeft.rotation.x,
      scarfFlutter + Math.sin(elapsed * 7) * (isMoving ? 0.12 : 0.02),
      dt * 10
    );
    this.scarfTailRight.rotation.x = THREE.MathUtils.lerp(
      this.scarfTailRight.rotation.x,
      scarfFlutter + Math.cos(elapsed * 7) * (isMoving ? 0.12 : 0.02),
      dt * 10
    );

    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    this.leftArm.rotation.x = -swing * 0.85;

    const umbrellaArmAngle = -1.05;
    this.rightArm.rotation.x = THREE.MathUtils.lerp(
      swing * 0.85,
      umbrellaArmAngle,
      this.umbrellaOpen
    );

    this.updateDust(dt);
    this.updateStickerBubble(dt, elapsed);
  }
}
