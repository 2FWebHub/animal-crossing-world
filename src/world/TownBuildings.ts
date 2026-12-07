import * as THREE from 'three';
import {
  addInkOutline,
  createCurvedBasicMaterial,
  createScallopRoofTexture,
  createStripedAwningTexture,
  createToonMaterial,
  INK_COLOR,
} from '../core/IllustrationStyle';

export interface AnimatedBuilding {
  group: THREE.Group;
  update?: (dt: number, elapsed: number) => void;
  setNightGlow?: (factor: number) => void;
  setSnowFactor?: (factor: number) => void;
}

function makeFramedWindow(
  width: number,
  height: number,
  glassMat: THREE.MeshToonMaterial,
  frameMat: THREE.MeshToonMaterial
): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.14), frameMat);
  addInkOutline(frame, 0.028);
  g.add(frame);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.18, height - 0.18, 0.16),
    glassMat
  );
  g.add(glass);

  const barV = new THREE.Mesh(new THREE.BoxGeometry(0.06, height - 0.14, 0.18), frameMat);
  const barH = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.06, 0.18), frameMat);
  g.add(barV, barH);
  return g;
}

/**
 * 1. 小鎮服務處 / 鐘樓市政廳 (Town Hall / Resident Services)
 */
export function createTownHall(x: number, z: number): AnimatedBuilding {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const stoneMat = createToonMaterial({ color: 0xe6dac9 });
  const wallMat = createToonMaterial({ color: 0xfff7e8 });
  const trimMat = createToonMaterial({ color: 0xd98a6c });
  const woodMat = createToonMaterial({ color: 0x8f5937 });
  const baseRoofColor = new THREE.Color(0xffffff);
  const snowColor = new THREE.Color(0xf6f9ff);
  const roofMat = createToonMaterial({
    map: createScallopRoofTexture('#e87c6f', '#d96659'),
    color: baseRoofColor.clone(),
  });
  const glassMat = createToonMaterial({
    color: 0xb4e3f8,
    emissive: new THREE.Color(0xffd075),
    emissiveIntensity: 0,
  });

  // Foundation & stone stairs
  const base = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.55, 5.2), stoneMat);
  base.position.y = 0.275;
  base.castShadow = true;
  base.receiveShadow = true;
  addInkOutline(base, 0.055);
  group.add(base);

  const steps = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 1.15), stoneMat);
  steps.position.set(0, 0.15, 2.95);
  steps.receiveShadow = true;
  addInkOutline(steps, 0.04);
  group.add(steps);

  // Main two-story cream body
  const walls = new THREE.Mesh(new THREE.BoxGeometry(7.4, 3.4, 4.7), wallMat);
  walls.position.y = 2.2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  addInkOutline(walls, 0.06);
  group.add(walls);

  // Decorative brick corner pilasters
  for (const sx of [-3.62, 3.62]) {
    for (const sz of [-2.28, 2.28]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.45, 0.45), trimMat);
      col.position.set(sx, 2.2, sz);
      addInkOutline(col, 0.032);
      group.add(col);
    }
  }

  // Pitched storybook roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.15, 0);
  roofShape.lineTo(0, 2.35);
  roofShape.lineTo(4.15, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 5.3,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -2.65);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.85;
  roof.castShadow = true;
  roof.receiveShadow = true;
  addInkOutline(roof, 0.068);
  group.add(roof);

  // Central Clock Tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.1, 3.1, 2.1), wallMat);
  tower.position.set(0, 5.85, 0.5);
  tower.castShadow = true;
  addInkOutline(tower, 0.055);
  group.add(tower);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.65, 1.8, 4), roofMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, 8.25, 0.5);
  spire.castShadow = true;
  addInkOutline(spire, 0.055);
  group.add(spire);

  // Cute pink waving town flag atop clock tower
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.15, 8), woodMat);
  flagPole.position.set(0, 9.6, 0.5);
  addInkOutline(flagPole, 0.02);
  group.add(flagPole);

  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.45, 0.06),
    createToonMaterial({ color: 0xff9ebc })
  );
  flag.position.set(0.42, 9.95, 0.5);
  addInkOutline(flag, 0.024);
  group.add(flag);

  // Clock Face + Ticking Hands (clearly above roof ridge!)
  const clockRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.76, 0.16, 20),
    createToonMaterial({ color: 0xf7c96e })
  );
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(0, 6.45, 1.58);
  addInkOutline(clockRim, 0.03);
  group.add(clockRim);

  const clockFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.62, 0.18, 20),
    createToonMaterial({ color: 0xfffef8 })
  );
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 6.45, 1.59);
  group.add(clockFace);

  const minuteHandPivot = new THREE.Group();
  minuteHandPivot.position.set(0, 6.45, 1.7);
  const minuteHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.46, 0.04),
    createCurvedBasicMaterial({ color: INK_COLOR })
  );
  minuteHand.position.y = 0.2;
  minuteHandPivot.add(minuteHand);
  group.add(minuteHandPivot);

  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.32, 0.04),
    createCurvedBasicMaterial({ color: INK_COLOR })
  );
  hourHand.position.set(0.11, 6.52, 1.69);
  hourHand.rotation.z = -0.85;
  group.add(hourHand);

  // Double wooden entrance door
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.05, 0.16), woodMat);
  door.position.set(0, 1.55, 2.38);
  addInkOutline(door, 0.035);
  group.add(door);

  // Front windows
  for (const wx of [-2.35, 2.35]) {
    const win = makeFramedWindow(1.15, 1.15, glassMat, woodMat);
    win.position.set(wx, 2.2, 2.38);
    group.add(win);
  }

  const warmLight = new THREE.PointLight(0xffc970, 0, 16, 1.5);
  warmLight.position.set(0, 3.1, 3.6);
  group.add(warmLight);

  return {
    group,
    update(_dt, elapsed) {
      minuteHandPivot.rotation.z = -elapsed * 0.25;
      flag.rotation.y = Math.sin(elapsed * 3.5) * 0.18;
    },
    setNightGlow(factor) {
      glassMat.emissiveIntensity = factor * 2.1;
      warmLight.intensity = factor * 3.2;
    },
    setSnowFactor(factor) {
      roofMat.color.copy(baseRoofColor).lerp(snowColor, factor * 0.72);
    },
  };
}

/**
 * 2. 中央許願噴水池 (Storybook Town Fountain)
 */
export function createTownFountain(x: number, z: number): AnimatedBuilding {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const stoneMat = createToonMaterial({ color: 0xf7efe2 });
  const waterMat = createToonMaterial({ color: 0x7fdcf0 });

  // Outer basin ring
  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.28, 10, 28), stoneMat);
  outerRim.rotation.x = Math.PI / 2;
  outerRim.position.y = 0.34;
  outerRim.castShadow = true;
  outerRim.receiveShadow = true;
  addInkOutline(outerRim, 0.042);
  group.add(outerRim);

  const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.35, 0.42, 24), stoneMat);
  basinWall.position.y = 0.21;
  basinWall.receiveShadow = true;
  addInkOutline(basinWall, 0.042);
  group.add(basinWall);

  // Sparkling turquoise pool (sits cleanly above basin wall!)
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(2.04, 2.04, 0.08, 24), waterMat);
  pool.position.y = 0.44;
  group.add(pool);

  // Central tiered pedestal
  const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.35, 12), stoneMat);
  ped1.position.y = 0.9;
  ped1.castShadow = true;
  addInkOutline(ped1, 0.036);
  group.add(ped1);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.42, 0.38, 16), stoneMat);
  bowl.position.y = 1.62;
  bowl.castShadow = true;
  addInkOutline(bowl, 0.038);
  group.add(bowl);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), stoneMat);
  finial.position.y = 2.15;
  addInkOutline(finial, 0.03);
  group.add(finial);

  // Animated water droplets arching from the top spout!
  const dropGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const dropMat = createToonMaterial({ color: 0xdaf7ff });
  const droplets: { mesh: THREE.Mesh; angle: number; phase: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const drop = new THREE.Mesh(dropGeo, dropMat);
    addInkOutline(drop, 0.018, 0x528aa3);
    group.add(drop);
    droplets.push({
      mesh: drop,
      angle: (i / 12) * Math.PI * 2,
      phase: (i % 4) * 0.25,
    });
  }

  return {
    group,
    update(_dt, elapsed) {
      for (const d of droplets) {
        const t = (elapsed * 0.9 + d.phase) % 1;
        const r = 0.12 + t * 1.45;
        const y = 2.25 + Math.sin(t * Math.PI) * 0.95 - t * 1.85;
        d.mesh.position.set(Math.cos(d.angle) * r, Math.max(0.42, y), Math.sin(d.angle) * r);
        const s = 0.75 + Math.sin(t * Math.PI) * 0.45;
        d.mesh.scale.setScalar(s);
      }
      pool.position.y = 0.44 + Math.sin(elapsed * 3.0) * 0.014;
    },
  };
}

/**
 * 3. 豆狸雜貨商店 (Nook-inspired General Store)
 */
export function createGeneralStore(x: number, z: number): AnimatedBuilding {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const wallMat = createToonMaterial({ color: 0xfff8e6 });
  const woodMat = createToonMaterial({ color: 0xa46c42 });
  const baseRoofColor = new THREE.Color(0xffffff);
  const snowColor = new THREE.Color(0xf6f9ff);
  const roofMat = createToonMaterial({
    map: createScallopRoofTexture('#6ec6b0', '#54b09a'),
    color: baseRoofColor.clone(),
  });
  const awningMat = createToonMaterial({
    map: createStripedAwningTexture('#6ec2e8', '#fffdf8'),
  });
  const glassMat = createToonMaterial({
    color: 0xbde8fa,
    emissive: new THREE.Color(0xffd478),
    emissiveIntensity: 0,
  });

  // Main wooden-trimmed shop body
  const base = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.4, 4.6), woodMat);
  base.position.y = 0.2;
  addInkOutline(base, 0.048);
  group.add(base);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.9, 4.2), wallMat);
  walls.position.y = 1.82;
  walls.castShadow = true;
  walls.receiveShadow = true;
  addInkOutline(walls, 0.056);
  group.add(walls);

  // Sloped store roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-3.45, 0);
  roofShape.lineTo(0, 1.95);
  roofShape.lineTo(3.45, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 4.85,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -2.425);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.2;
  roof.castShadow = true;
  addInkOutline(roof, 0.062);
  group.add(roof);

  // Cute striped awning across the front
  const awning = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.16, 1.45), awningMat);
  awning.position.set(0, 2.75, 2.65);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  addInkOutline(awning, 0.04);
  group.add(awning);

  // Leaf shop sign above awning
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.78, 0.16),
    createToonMaterial({ color: 0xf7dca9 })
  );
  signBoard.position.set(0, 3.85, 2.42);
  addInkOutline(signBoard, 0.036);
  group.add(signBoard);

  const leafBadge = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    createToonMaterial({ color: 0x67cc5a })
  );
  leafBadge.scale.set(1.35, 0.9, 0.45);
  leafBadge.position.set(0, 3.85, 2.54);
  addInkOutline(leafBadge, 0.024);
  group.add(leafBadge);

  // Shop door & display windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 0.16), woodMat);
  door.position.set(-1.35, 1.32, 2.12);
  addInkOutline(door, 0.032);
  group.add(door);

  const displayWin = makeFramedWindow(2.4, 1.35, glassMat, woodMat);
  displayWin.position.set(1.15, 1.55, 2.12);
  group.add(displayWin);

  // Wooden fruit display crate out front
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 0.75), woodMat);
  crate.position.set(1.75, 0.34, 2.75);
  crate.castShadow = true;
  addInkOutline(crate, 0.034);
  group.add(crate);

  const displayColors = [0xf4606c, 0xffa842, 0xffa6bd];
  for (let i = 0; i < 3; i++) {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 10, 8),
      createToonMaterial({ color: displayColors[i] })
    );
    ball.position.set(1.4 + i * 0.35, 0.76, 2.75);
    addInkOutline(ball, 0.022);
    group.add(ball);
  }

  const light = new THREE.PointLight(0xffcb74, 0, 14, 1.6);
  light.position.set(0, 2.4, 3.2);
  group.add(light);

  return {
    group,
    setNightGlow(factor) {
      glassMat.emissiveIntensity = factor * 2.2;
      light.intensity = factor * 3.0;
    },
    setSnowFactor(factor) {
      roofMat.color.copy(baseRoofColor).lerp(snowColor, factor * 0.72);
    },
  };
}

/**
 * 4. 小鎮麵包咖啡屋 (Storybook Bakery Café + Outdoor Parasol Table)
 */
export function createBakeryCafe(x: number, z: number): AnimatedBuilding {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const wallMat = createToonMaterial({ color: 0xfff5f2 });
  const woodMat = createToonMaterial({ color: 0x9b643f });
  const baseRoofColor = new THREE.Color(0xffffff);
  const snowColor = new THREE.Color(0xf6f9ff);
  const roofMat = createToonMaterial({
    map: createScallopRoofTexture('#ffa6be', '#f289a6'),
    color: baseRoofColor.clone(),
  });
  const awningMat = createToonMaterial({
    map: createStripedAwningTexture('#ff9ebc', '#fffdf8'),
  });
  const glassMat = createToonMaterial({
    color: 0xc2ebfc,
    emissive: new THREE.Color(0xffcf78),
    emissiveIntensity: 0,
  });

  const walls = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.8, 4.1), wallMat);
  walls.position.y = 1.45;
  walls.castShadow = true;
  walls.receiveShadow = true;
  addInkOutline(walls, 0.055);
  group.add(walls);

  const cafeRoofShape = new THREE.Shape();
  cafeRoofShape.moveTo(-3.3, 0);
  cafeRoofShape.lineTo(0, 1.85);
  cafeRoofShape.lineTo(3.3, 0);
  cafeRoofShape.closePath();
  const cafeRoofGeo = new THREE.ExtrudeGeometry(cafeRoofShape, {
    depth: 4.65,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  cafeRoofGeo.translate(0, 0, -2.325);
  const roof = new THREE.Mesh(cafeRoofGeo, roofMat);
  roof.position.y = 2.8;
  roof.castShadow = true;
  addInkOutline(roof, 0.06);
  group.add(roof);

  // Pink & cream café awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.15, 1.35), awningMat);
  awning.position.set(0, 2.48, 2.55);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  addInkOutline(awning, 0.038);
  group.add(awning);

  // Golden donut roof sign!
  const donut = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.16, 10, 18),
    createToonMaterial({ color: 0xf4b95a })
  );
  donut.position.set(0, 3.45, 2.38);
  addInkOutline(donut, 0.03);
  group.add(donut);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.16), woodMat);
  door.position.set(1.3, 0.95, 2.08);
  addInkOutline(door, 0.032);
  group.add(door);

  const win = makeFramedWindow(2.2, 1.3, glassMat, woodMat);
  win.position.set(-1.1, 1.35, 2.08);
  group.add(win);

  // Outdoor Café Table + Striped Parasol Umbrella right in front!
  const patio = new THREE.Group();
  patio.position.set(-1.85, 0, 3.9);

  const tablePole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.55, 8), woodMat);
  tablePole.position.y = 1.27;
  tablePole.castShadow = true;
  addInkOutline(tablePole, 0.022);
  patio.add(tablePole);

  const tableTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.82, 0.82, 0.12, 16),
    createToonMaterial({ color: 0xfffaf0 })
  );
  tableTop.position.y = 0.78;
  tableTop.castShadow = true;
  addInkOutline(tableTop, 0.032);
  patio.add(tableTop);

  const parasol = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.62, 10), awningMat);
  parasol.position.y = 2.55;
  parasol.castShadow = true;
  addInkOutline(parasol, 0.042);
  patio.add(parasol);

  // Two cute tiny stools
  for (const sx of [-1.15, 1.15]) {
    const stool = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.24, 0.48, 10),
      createToonMaterial({ color: 0xffc6d5 })
    );
    stool.position.set(sx, 0.24, 0.1);
    stool.castShadow = true;
    addInkOutline(stool, 0.028);
    patio.add(stool);
  }
  group.add(patio);

  const light = new THREE.PointLight(0xffc970, 0, 14, 1.6);
  light.position.set(0, 2.3, 3.2);
  group.add(light);

  return {
    group,
    setNightGlow(factor) {
      glassMat.emissiveIntensity = factor * 2.2;
      light.intensity = factor * 3.0;
    },
    setSnowFactor(factor) {
      roofMat.color.copy(baseRoofColor).lerp(snowColor, factor * 0.72);
    },
  };
}

/**
 * 5. 小鎮博物館 (Owl-inspired Storybook Museum)
 */
export function createMuseum(x: number, z: number): AnimatedBuilding {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const marbleMat = createToonMaterial({ color: 0xfbf5ea });
  const trimMat = createToonMaterial({ color: 0xe6d8c3 });
  const baseDomeColor = new THREE.Color(0x6ec3ba);
  const snowColor = new THREE.Color(0xf0f7fc);
  const domeMat = createToonMaterial({ color: baseDomeColor.clone() });
  const goldMat = createToonMaterial({ color: 0xf7cf65 });
  const woodMat = createToonMaterial({ color: 0x8b5736 });
  const glassMat = createToonMaterial({
    color: 0xbde8fa,
    emissive: new THREE.Color(0xffd478),
    emissiveIntensity: 0,
  });

  // Grand stepped stone plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.55, 5.8), trimMat);
  plinth.position.y = 0.275;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  addInkOutline(plinth, 0.055);
  group.add(plinth);

  // Main gallery hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.3, 4.8), marbleMat);
  hall.position.set(0, 2.15, -0.2);
  hall.castShadow = true;
  hall.receiveShadow = true;
  addInkOutline(hall, 0.062);
  group.add(hall);

  // 4 Classical front portico columns
  const colGeo = new THREE.CylinderGeometry(0.24, 0.28, 3.25, 10);
  for (const cx of [-2.8, -1.2, 1.2, 2.8]) {
    const col = new THREE.Mesh(colGeo, marbleMat);
    col.position.set(cx, 2.15, 2.55);
    col.castShadow = true;
    addInkOutline(col, 0.036);
    group.add(col);
  }

  // Triangular pediment roof over portico
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-3.9, 0);
  pedShape.lineTo(0, 1.55);
  pedShape.lineTo(3.9, 0);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 1.0, bevelEnabled: false });
  pedGeo.translate(0, 0, -0.5);
  const pediment = new THREE.Mesh(pedGeo, trimMat);
  pediment.position.set(0, 3.78, 2.45);
  pediment.castShadow = true;
  addInkOutline(pediment, 0.052);
  group.add(pediment);

  // Iconic Mint-Teal Observatory Dome!
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    domeMat
  );
  dome.position.set(0, 3.78, -0.2);
  dome.castShadow = true;
  addInkOutline(dome, 0.065);
  group.add(dome);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), goldMat);
  finial.position.set(0, 6.32, -0.2);
  addInkOutline(finial, 0.03);
  group.add(finial);

  // Grand double museum doors + glowing windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.15, 0.16), woodMat);
  door.position.set(0, 1.62, 2.22);
  addInkOutline(door, 0.035);
  group.add(door);

  for (const wx of [-2.3, 2.3]) {
    const win = makeFramedWindow(1.05, 1.45, glassMat, woodMat);
    win.position.set(wx, 2.1, 2.22);
    group.add(win);
  }

  const light = new THREE.PointLight(0xffd278, 0, 16, 1.5);
  light.position.set(0, 3.2, 3.4);
  group.add(light);

  return {
    group,
    setNightGlow(factor) {
      glassMat.emissiveIntensity = factor * 2.1;
      light.intensity = factor * 3.2;
    },
    setSnowFactor(factor) {
      domeMat.color.copy(baseDomeColor).lerp(snowColor, factor * 0.65);
    },
  };
}

/**
 * 6. 山丘旋轉風車 (Rotating Storybook Windmill)
 */
export function createWindmill(x: number, z: number): AnimatedBuilding {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const towerMat = createToonMaterial({ color: 0xfff8ec });
  const baseRoofColor = new THREE.Color(0xffffff);
  const snowColor = new THREE.Color(0xf6f9ff);
  const capMat = createToonMaterial({
    map: createScallopRoofTexture('#f4908e', '#e57775'),
    color: baseRoofColor.clone(),
  });
  const woodMat = createToonMaterial({ color: 0xa46c42 });
  const sailMat = createToonMaterial({ color: 0xfff3d6 });
  const glassMat = createToonMaterial({
    color: 0xbde8fa,
    emissive: new THREE.Color(0xffd478),
    emissiveIntensity: 0,
  });

  // Tapered cream windmill tower
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.25, 6.2, 14), towerMat);
  tower.position.y = 3.1;
  tower.castShadow = true;
  tower.receiveShadow = true;
  addInkOutline(tower, 0.062);
  group.add(tower);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.85, 2.1, 14), capMat);
  cap.position.y = 7.15;
  cap.castShadow = true;
  addInkOutline(cap, 0.058);
  group.add(cap);

  // Cute round door & glowing window
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.55, 0.2), woodMat);
  door.position.set(0, 0.78, 2.08);
  addInkOutline(door, 0.032);
  group.add(door);

  const win = makeFramedWindow(0.85, 0.85, glassMat, woodMat);
  win.position.set(0, 3.25, 1.85);
  group.add(win);

  // Spinning 4-blade Windmill Rotor
  const rotor = new THREE.Group();
  rotor.position.set(0, 5.45, 1.65);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.45, 10), woodMat);
  hub.rotation.x = Math.PI / 2;
  addInkOutline(hub, 0.032);
  rotor.add(hub);

  for (let i = 0; i < 4; i++) {
    const armGroup = new THREE.Group();
    armGroup.rotation.z = (i * Math.PI) / 2;

    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 0.12), woodMat);
    spar.position.y = 1.85;
    spar.castShadow = true;
    addInkOutline(spar, 0.028);
    armGroup.add(spar);

    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.55, 0.07), sailMat);
    sail.position.set(0.55, 2.15, 0.04);
    sail.castShadow = true;
    addInkOutline(sail, 0.03);
    armGroup.add(sail);

    rotor.add(armGroup);
  }
  group.add(rotor);

  return {
    group,
    update(dt) {
      rotor.rotation.z -= dt * 0.65;
    },
    setNightGlow(factor) {
      glassMat.emissiveIntensity = factor * 2.1;
    },
    setSnowFactor(factor) {
      capMat.color.copy(baseRoofColor).lerp(snowColor, factor * 0.72);
    },
  };
}

/**
 * 7. 紅白海濱燈塔 (Coastal Striped Lighthouse with Night Rotating Beam!)
 */
export function createLighthouse(x: number, z: number): AnimatedBuilding {
  const group = new THREE.Group();
  group.position.set(x, -0.22, z);

  const creamMat = createToonMaterial({ color: 0xfffaf2 });
  const redMat = createToonMaterial({ color: 0xef6c69 });
  const ironMat = createToonMaterial({ color: 0x4b423c });
  const lanternGlassMat = createToonMaterial({
    color: 0xfff6d1,
    emissive: new THREE.Color(0xffd66b),
    emissiveIntensity: 0.3,
  });

  // 4 Alternating red & cream tapered segments
  const segSpecs: [number, number, number, number, THREE.MeshToonMaterial][] = [
    [1.7, 2.0, 2.0, 1.0, redMat],
    [1.42, 1.7, 2.0, 3.0, creamMat],
    [1.16, 1.42, 2.0, 5.0, redMat],
    [0.95, 1.16, 1.8, 6.9, creamMat],
  ];
  for (const [rt, rb, h, cy, mat] of segSpecs) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 14), mat);
    seg.position.y = cy;
    seg.castShadow = true;
    seg.receiveShadow = true;
    addInkOutline(seg, 0.058);
    group.add(seg);
  }

  // Observation balcony & lantern room
  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.25, 0.28, 14), ironMat);
  balcony.position.y = 7.9;
  addInkOutline(balcony, 0.042);
  group.add(balcony);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 1.25, 12), lanternGlassMat);
  lantern.position.y = 8.65;
  addInkOutline(lantern, 0.038);
  group.add(lantern);

  const domeCap = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.15, 12), redMat);
  domeCap.position.y = 9.8;
  addInkOutline(domeCap, 0.048);
  group.add(domeCap);

  // Rotating golden light beam cone visible at dusk & night!
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 8.65;

  const beamMat = createCurvedBasicMaterial({
    color: 0xffe484,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamGeo = new THREE.ConeGeometry(2.8, 14, 14, 1, true);
  beamGeo.translate(0, -7, 0);
  beamGeo.rotateX(Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.z = 0.7;
  beamPivot.add(beam);
  group.add(beamPivot);

  const beaconLight = new THREE.PointLight(0xffd773, 0, 22, 1.4);
  beaconLight.position.y = 8.7;
  group.add(beaconLight);

  return {
    group,
    update(dt) {
      beamPivot.rotation.y += dt * 0.75;
    },
    setNightGlow(factor) {
      lanternGlassMat.emissiveIntensity = 0.3 + factor * 3.0;
      beamMat.opacity = factor * 0.28;
      beaconLight.intensity = factor * 4.5;
    },
  };
}

/**
 * 8. 鄰居可愛小屋 (Cozy Villager Neighbor Cottage)
 */
export function createNeighborHouse(
  x: number,
  z: number,
  roofLightHex: string,
  roofDarkHex: string,
  mailboxHex: number
): AnimatedBuilding {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const foundationMat = createToonMaterial({ color: 0xe6d9c7 });
  const wallMat = createToonMaterial({ color: 0xfffaf0 });
  const baseRoofColor = new THREE.Color(0xffffff);
  const snowColor = new THREE.Color(0xf6f9ff);
  const roofMat = createToonMaterial({
    map: createScallopRoofTexture(roofLightHex, roofDarkHex),
    color: baseRoofColor.clone(),
  });
  const woodMat = createToonMaterial({ color: 0x9b643f });
  const glassMat = createToonMaterial({
    color: 0xb4e3f8,
    emissive: new THREE.Color(0xffd075),
    emissiveIntensity: 0,
  });

  const foundation = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.38, 3.8), foundationMat);
  foundation.position.y = 0.19;
  foundation.receiveShadow = true;
  addInkOutline(foundation, 0.046);
  group.add(foundation);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 3.5), wallMat);
  walls.position.y = 1.55;
  walls.castShadow = true;
  walls.receiveShadow = true;
  addInkOutline(walls, 0.052);
  group.add(walls);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.6, 0);
  roofShape.lineTo(0, 1.9);
  roofShape.lineTo(2.6, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 4.15,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -2.075);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 2.7;
  roof.castShadow = true;
  addInkOutline(roof, 0.058);
  group.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.58, 0.15), woodMat);
  door.position.set(0, 1.15, 1.78);
  addInkOutline(door, 0.032);
  group.add(door);

  for (const wx of [-1.25, 1.25]) {
    const win = makeFramedWindow(0.84, 0.84, glassMat, woodMat);
    win.position.set(wx, 1.55, 1.78);
    group.add(win);
  }

  // Cute mailbox
  const mbPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 8), woodMat);
  mbPost.position.set(2.45, 0.45, 1.85);
  addInkOutline(mbPost, 0.025);
  const mbBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.3, 0.56),
    createToonMaterial({ color: mailboxHex })
  );
  mbBox.position.set(2.45, 0.95, 1.85);
  addInkOutline(mbBox, 0.028);
  group.add(mbPost, mbBox);

  const porchLight = new THREE.PointLight(0xffc970, 0, 11, 1.7);
  porchLight.position.set(0, 2.2, 2.5);
  group.add(porchLight);

  return {
    group,
    setNightGlow(factor) {
      glassMat.emissiveIntensity = factor * 2.0;
      porchLight.intensity = factor * 2.4;
    },
    setSnowFactor(factor) {
      roofMat.color.copy(baseRoofColor).lerp(snowColor, factor * 0.72);
    },
  };
}

/**
 * 9. 小鎮布告欄 (Animal Crossing Wooden Notice Board)
 */
export function createNoticeBoard(x: number, z: number): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const woodMat = createToonMaterial({ color: 0xa46c42 });
  const boardMat = createToonMaterial({ color: 0xe6c391 });
  const roofMat = createToonMaterial({ color: 0x6ec6b0 });

  for (const px of [-0.95, 0.95]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.0, 8), woodMat);
    post.position.set(px, 1.0, 0);
    post.castShadow = true;
    addInkOutline(post, 0.028);
    group.add(post);
  }

  const board = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 0.14), boardMat);
  board.position.y = 1.38;
  board.castShadow = true;
  addInkOutline(board, 0.036);
  group.add(board);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.14, 0.75), roofMat);
  awning.position.set(0, 2.05, 0.12);
  awning.rotation.x = 0.25;
  addInkOutline(awning, 0.032);
  group.add(awning);

  // Cute pinned pastel notes
  const noteSpecs: [number, number, number][] = [
    [-0.45, 1.48, 0xfff8c9],
    [0.12, 1.52, 0xffd6e0],
    [0.52, 1.24, 0xd8f3ff],
  ];
  for (const [nx, ny, col] of noteSpecs) {
    const note = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.42, 0.04),
      createToonMaterial({ color: col })
    );
    note.position.set(nx, ny, 0.09);
    note.rotation.z = nx * 0.25;
    addInkOutline(note, 0.014);
    group.add(note);
  }

  return group;
}
