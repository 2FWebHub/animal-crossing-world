import * as THREE from 'three';
import {
  addInkOutline,
  createPaintedGrassTexture,
  createPaintedSandTexture,
  createToonMaterial,
  INK_COLOR,
} from '../core/IllustrationStyle';

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

export class IslandTerrain {
  public readonly group = new THREE.Group();

  public readonly beachHalfW = 20.5;
  public readonly beachHalfD = 16.5;
  public readonly beachCornerRadius = 6.2;

  private readonly grassMaterial: THREE.MeshToonMaterial;
  private readonly sandMaterial: THREE.MeshToonMaterial;
  private readonly oceanMaterial: THREE.ShaderMaterial;
  private readonly foamMesh: THREE.Mesh;

  private readonly springGrassTint = new THREE.Color(0xffffff);
  private readonly snowGrassTint = new THREE.Color(0xf6f9fd);
  private readonly springSandTint = new THREE.Color(0xffffff);
  private readonly snowSandTint = new THREE.Color(0xf1f4fa);

  constructor() {
    // 1. Hand-painted flat meadow plateau (top at y = 0)
    const grassShape = createRoundedRectShape(34, 26, 6.0);
    const grassGeo = new THREE.ExtrudeGeometry(grassShape, {
      depth: 0.45,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.18,
      bevelSegments: 3,
    });
    grassGeo.rotateX(Math.PI / 2);
    grassGeo.translate(0, -0.14, 0);

    this.grassMaterial = createToonMaterial({
      map: createPaintedGrassTexture(),
    });
    const grassMesh = new THREE.Mesh(grassGeo, this.grassMaterial);
    grassMesh.receiveShadow = true;
    this.group.add(grassMesh);

    // Subtle hand-drawn warm-brown border line outlining the grass plateau edge
    const grassEdgePts = grassShape.getPoints(48).map((p) => new THREE.Vector3(p.x, 0.015, p.y));
    grassEdgePts.push(grassEdgePts[0].clone());
    const grassOutlineLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(grassEdgePts),
      new THREE.LineBasicMaterial({ color: INK_COLOR, transparent: true, opacity: 0.5 })
    );
    this.group.add(grassOutlineLine);

    // 2. Surrounding creamy painted sandy beach (top at y = -0.22)
    const sandShape = createRoundedRectShape(43, 35, 8.2);
    const sandGeo = new THREE.ExtrudeGeometry(sandShape, {
      depth: 0.8,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.25,
      bevelSegments: 3,
    });
    sandGeo.rotateX(Math.PI / 2);
    sandGeo.translate(0, -0.34, 0);

    this.sandMaterial = createToonMaterial({
      map: createPaintedSandTexture(),
    });
    const sandMesh = new THREE.Mesh(sandGeo, this.sandMaterial);
    sandMesh.receiveShadow = true;
    this.group.add(sandMesh);

    // 3. Soft storybook foam ring around the beach
    const foamShape = createRoundedRectShape(44.5, 36.5, 8.8);
    const foamGeo = new THREE.ShapeGeometry(foamShape, 24);
    foamGeo.rotateX(-Math.PI / 2);
    const foamMat = new THREE.MeshBasicMaterial({
      color: 0xfffdf8,
      transparent: true,
      opacity: 0.72,
    });
    this.foamMesh = new THREE.Mesh(foamGeo, foamMat);
    this.foamMesh.position.y = -0.58;
    this.group.add(this.foamMesh);

    // 4. Illustrated cel-shaded pastel sea
    const oceanGeo = new THREE.PlaneGeometry(340, 340, 64, 64);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x58b5da) },
        uShallowColor: { value: new THREE.Color(0x88dce6) },
        uSparkleColor: { value: new THREE.Color(0xfffdf5) },
        uNightFactor: { value: 0 },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 pos = position;
          float wave = sin(pos.x * 0.2 + uTime * 1.3) * 0.07
                     + cos(pos.z * 0.17 + uTime * 1.0) * 0.07;
          pos.y += wave;
          vWave = wave;
          vec4 worldPos = modelMatrix * vec4(pos, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSparkleColor;
        uniform float uNightFactor;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          float dist = length(vWorldPos.xz * vec2(0.85, 1.05));
          // Stepped illustration water bands
          float shallowBand = step(dist, 26.0) * 0.65 + step(dist, 34.0) * 0.35;
          vec3 baseCol = mix(uDeepColor, uShallowColor, shallowBand);

          // Crisp illustrated white wave dashes
          float ripple = sin(vWorldPos.x * 0.58 + uTime * 1.45) * cos(vWorldPos.z * 0.58 - uTime * 1.1);
          float sparkle = step(0.76, ripple + vWave * 2.0) * (1.0 - uNightFactor * 0.45);
          baseCol = mix(baseCol, uSparkleColor, sparkle * 0.52);

          baseCol = mix(baseCol, baseCol * vec3(0.36, 0.46, 0.66), uNightFactor);
          gl_FragColor = vec4(baseCol, 1.0);
        }
      `,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMaterial);
    oceanMesh.position.y = -0.68;
    this.group.add(oceanMesh);

    this.buildSteppingPath();
    this.buildWoodenPier();
  }

  private buildSteppingPath(): void {
    const stoneMat = createToonMaterial({ color: 0xfef4e4 });
    const warmTileMat = createToonMaterial({ color: 0xf8dfc4 });
    const pinkRimMat = createToonMaterial({ color: 0xf7c5c8 });

    // Cozy pastel storybook central plaza
    const plaza = new THREE.Mesh(new THREE.CylinderGeometry(3.45, 3.55, 0.08, 28), pinkRimMat);
    plaza.position.set(0, 0.02, 0.8);
    plaza.receiveShadow = true;
    addInkOutline(plaza, 0.035);
    this.group.add(plaza);

    const innerRing = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 0.09, 28), stoneMat);
    innerRing.position.set(0, 0.03, 0.8);
    innerRing.receiveShadow = true;
    this.group.add(innerRing);

    const stoneCoords: [number, number, number][] = [
      [0, -4.1, 0.62],
      [0.25, -2.9, 0.55],
      [-0.2, 4.7, 0.62],
      [0.22, 6.0, 0.58],
      [-0.18, 7.3, 0.64],
      [0.15, 8.6, 0.56],
      [-0.1, 9.9, 0.62],
      [0.08, 11.2, 0.58],
      [0, 12.5, 0.6],
      [-4.2, 0.8, 0.52],
      [-5.6, 1.0, 0.48],
      [4.2, 0.8, 0.52],
      [5.6, 0.6, 0.48],
    ];

    const stepGeo = new THREE.CylinderGeometry(1, 1.04, 0.07, 12);
    for (const [x, z, r] of stoneCoords) {
      const stone = new THREE.Mesh(stepGeo, Math.abs(x) > 3 ? warmTileMat : stoneMat);
      stone.scale.set(r, 1, r * 0.88);
      stone.position.set(x, 0.02, z);
      stone.rotation.y = (x + z) * 0.7;
      stone.receiveShadow = true;
      addInkOutline(stone, 0.04);
      this.group.add(stone);
    }
  }

  private buildWoodenPier(): void {
    const pierGroup = new THREE.Group();
    const plankMat = createToonMaterial({ color: 0xd9a06c });
    const postMat = createToonMaterial({ color: 0xa66f43 });

    const plankGeo = new THREE.BoxGeometry(3.2, 0.14, 0.52);
    for (let i = 0; i < 12; i++) {
      const plank = new THREE.Mesh(plankGeo, plankMat);
      plank.position.set(0, -0.14, 15.4 + i * 0.62);
      plank.castShadow = true;
      plank.receiveShadow = true;
      addInkOutline(plank, 0.032);
      pierGroup.add(plank);
    }

    const postGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.4, 8);
    for (const z of [16.2, 18.8, 21.8]) {
      for (const side of [-1.42, 1.42]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(side, -0.52, z);
        post.castShadow = true;
        addInkOutline(post, 0.035);
        pierGroup.add(post);
      }
    }

    const beamGeo = new THREE.BoxGeometry(0.18, 0.18, 7.6);
    for (const side of [-1.35, 1.35]) {
      const beam = new THREE.Mesh(beamGeo, postMat);
      beam.position.set(side, -0.26, 18.9);
      pierGroup.add(beam);
    }

    this.group.add(pierGroup);
  }

  public getSurfaceY(x: number, z: number): number {
    if (Math.abs(x) <= 1.55 && z >= 15.0 && z <= 22.4) {
      return -0.07;
    }

    const gx = Math.max(Math.abs(x) - (17 - 6), 0);
    const gz = Math.max(Math.abs(z) - (13 - 6), 0);
    const gDist = Math.hypot(gx, gz);
    if (gDist <= 5.85) return 0;
    if (gDist <= 6.45) {
      const t = (gDist - 5.85) / 0.6;
      return THREE.MathUtils.lerp(0, -0.22, t);
    }
    return -0.22;
  }

  public isWalkable(x: number, z: number): boolean {
    if (Math.abs(x) <= 1.32 && z >= 14.5 && z <= 22.1) {
      return true;
    }
    const dx = Math.max(Math.abs(x) - (this.beachHalfW - this.beachCornerRadius), 0);
    const dz = Math.max(Math.abs(z) - (this.beachHalfD - this.beachCornerRadius), 0);
    return Math.hypot(dx, dz) <= this.beachCornerRadius;
  }

  public update(elapsed: number, nightGlow: number, snowFactor: number): void {
    this.oceanMaterial.uniforms.uTime.value = elapsed;
    this.oceanMaterial.uniforms.uNightFactor.value = nightGlow;

    const foamPulse = 1 + Math.sin(elapsed * 1.65) * 0.014;
    this.foamMesh.scale.set(foamPulse, 1, foamPulse);

    this.grassMaterial.color.copy(this.springGrassTint).lerp(this.snowGrassTint, snowFactor * 0.92);
    this.sandMaterial.color.copy(this.springSandTint).lerp(this.snowSandTint, snowFactor * 0.45);
  }
}
