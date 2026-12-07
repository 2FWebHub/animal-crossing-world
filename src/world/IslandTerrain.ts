import * as THREE from 'three';
import {
  addInkOutline,
  createPaintedGrassTexture,
  createPaintedSandTexture,
  createToonMaterial,
} from '../core/IllustrationStyle';
import { worldCurveUniforms } from '../core/WorldCurve';

export interface BridgeSpec {
  x: number;
  z: number;
  halfWidth: number;
  halfLength: number;
}

export class IslandTerrain {
  public readonly group = new THREE.Group();

  // 5x expanded island dimensions (~5.4x area of original 34x26)
  public readonly grassHalfW = 40;
  public readonly grassHalfD = 31;
  public readonly grassCornerRadius = 11.5;

  public readonly beachHalfW = 47;
  public readonly beachHalfD = 38;
  public readonly beachCornerRadius = 14.5;

  public readonly riverHalfWidth = 2.45;
  public readonly bridges: BridgeSpec[] = [];

  private readonly grassMaterial: THREE.MeshToonMaterial;
  private readonly sandMaterial: THREE.MeshToonMaterial;
  private readonly oceanMaterial: THREE.ShaderMaterial;

  private readonly springGrassTint = new THREE.Color(0xffffff);
  private readonly snowGrassTint = new THREE.Color(0xf6f9fd);
  private readonly springSandTint = new THREE.Color(0xffffff);
  private readonly snowSandTint = new THREE.Color(0xf1f4fa);

  constructor() {
    // Define two arched bridges across the east-west meandering river
    const bridgeXs = [-14, 14];
    for (const bx of bridgeXs) {
      this.bridges.push({
        x: bx,
        z: this.getRiverCenterZ(bx),
        halfWidth: 1.95,
        halfLength: 3.55,
      });
    }

    // 1. Subdivided grassy island mesh (smoothly curves like a round planet!)
    const grassTex = createPaintedGrassTexture();
    grassTex.repeat.set(14, 11);
    this.grassMaterial = createToonMaterial({ map: grassTex });

    const grassGeo = new THREE.PlaneGeometry(86, 68, 120, 96);
    grassGeo.rotateX(-Math.PI / 2);
    const gPos = grassGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < gPos.count; i++) {
      const x = gPos.getX(i);
      const z = gPos.getZ(i);

      const sdfGrass = this.signedDistRoundedRect(
        x,
        z,
        this.grassHalfW,
        this.grassHalfD,
        this.grassCornerRadius
      );

      // Edge dropoff down into beach/ocean
      let y = 0;
      if (sdfGrass > 0) {
        y = -Math.min(1.15, sdfGrass * 0.42);
      } else if (sdfGrass > -0.7) {
        // Soft rounded grassy lip
        const t = (sdfGrass + 0.7) / 0.7;
        y = -t * t * 0.08;
      }

      // Carve meandering river channel smoothly into terrain
      const riverDist = Math.abs(z - this.getRiverCenterZ(x));
      if (riverDist < this.riverHalfWidth + 1.1) {
        const t = THREE.MathUtils.clamp(
          1 - (riverDist - (this.riverHalfWidth - 0.5)) / 1.6,
          0,
          1
        );
        const smoothT = t * t * (3 - 2 * t);
        y = Math.min(y, -smoothT * 0.92);
      }

      gPos.setY(i, y);
    }
    grassGeo.computeVertexNormals();
    const grassMesh = new THREE.Mesh(grassGeo, this.grassMaterial);
    grassMesh.receiveShadow = true;
    grassMesh.frustumCulled = false;
    this.group.add(grassMesh);

    // 2. Subdivided sandy beach ring underneath & around grass
    const sandTex = createPaintedSandTexture();
    sandTex.repeat.set(15, 12);
    this.sandMaterial = createToonMaterial({ map: sandTex });

    const sandGeo = new THREE.PlaneGeometry(102, 84, 100, 84);
    sandGeo.rotateX(-Math.PI / 2);
    const sPos = sandGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const z = sPos.getZ(i);
      const sdfBeach = this.signedDistRoundedRect(
        x,
        z,
        this.beachHalfW,
        this.beachHalfD,
        this.beachCornerRadius
      );
      let y = -0.26;
      if (sdfBeach > 0) {
        y = -0.26 - Math.min(1.2, sdfBeach * 0.35);
      }
      // Dip wide under river so sand never pokes through sloping grassy riverbanks
      const riverDist = Math.abs(z - this.getRiverCenterZ(x));
      if (riverDist < this.riverHalfWidth + 2.4) {
        y = Math.min(y, -1.15);
      }
      sPos.setY(i, y);
    }
    sandGeo.computeVertexNormals();
    const sandMesh = new THREE.Mesh(sandGeo, this.sandMaterial);
    sandMesh.receiveShadow = true;
    sandMesh.frustumCulled = false;
    this.group.add(sandMesh);

    // 3. Curved Storybook Ocean & River Water Plane (flows cleanly through carved river channel!)
    const oceanGeo = new THREE.PlaneGeometry(360, 360, 128, 128);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color(0x52b0d6) },
        uShallowColor: { value: new THREE.Color(0x88dce8) },
        uSparkleColor: { value: new THREE.Color(0xfffdf6) },
        uNightFactor: { value: 0 },
        uCurveOrigin: worldCurveUniforms.uCurveOrigin,
        uCurveStrength: worldCurveUniforms.uCurveStrength,
      },
      vertexShader: `
        uniform float uTime;
        uniform vec3 uCurveOrigin;
        uniform float uCurveStrength;
        varying vec3 vWorldPos;
        varying float vWave;
        void main() {
          vec3 pos = position;
          float wave = sin(pos.x * 0.22 + uTime * 1.4) * 0.055
                     + cos(pos.z * 0.18 + uTime * 1.1) * 0.055;
          pos.y += wave;
          vWave = wave;
          vec4 worldPos = modelMatrix * vec4(pos, 1.0);
          vWorldPos = worldPos.xyz;
          vec2 curveDelta = worldPos.xz - uCurveOrigin.xz;
          worldPos.y -= dot(curveDelta, curveDelta) * uCurveStrength;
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
          // Stepped illustration water bands near the island & inside the river
          vec2 rel = abs(vWorldPos.xz) - vec2(32.5, 23.5);
          float edgeDist = length(max(rel, 0.0));
          float shallowBand = step(edgeDist, 21.0) * 0.68 + step(edgeDist, 30.0) * 0.32;
          vec3 baseCol = mix(uDeepColor, uShallowColor, shallowBand);

          // Animated illustrated white wave dashes & shore sparkles
          float ripple = sin(vWorldPos.x * 0.55 + uTime * 1.55) * cos(vWorldPos.z * 0.55 - uTime * 1.15);
          float sparkle = step(0.76, ripple + vWave * 2.2) * (1.0 - uNightFactor * 0.45);
          baseCol = mix(baseCol, uSparkleColor, sparkle * 0.52);

          // Foam line right along the outer beach shore
          float foamBand = smoothstep(14.0, 15.1, edgeDist) * (1.0 - smoothstep(15.6, 16.5, edgeDist));
          baseCol = mix(baseCol, uSparkleColor, foamBand * 0.55);

          baseCol = mix(baseCol, baseCol * vec3(0.36, 0.46, 0.66), uNightFactor);
          gl_FragColor = vec4(baseCol, 1.0);
        }
      `,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMaterial);
    oceanMesh.position.y = -0.46;
    oceanMesh.frustumCulled = false;
    this.group.add(oceanMesh);

    // 4. Grand Town Plaza, Cobble Roads, Arched Bridges & Southern Pier
    this.buildTownRoadsAndPlaza();
    this.buildBridges();
    this.buildWoodenPier();
  }

  public getRiverCenterZ(x: number): number {
    return 13.5 + Math.sin(x * 0.085) * 3.6;
  }

  private signedDistRoundedRect(
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    radius: number
  ): number {
    const qx = Math.abs(x) - (halfW - radius);
    const qz = Math.abs(z) - (halfD - radius);
    return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - radius;
  }

  private buildTownRoadsAndPlaza(): void {
    const creamStoneMat = createToonMaterial({ color: 0xfef4e4 });
    const warmCobbleMat = createToonMaterial({ color: 0xf6dec2 });
    const pinkRimMat = createToonMaterial({ color: 0xf7c5c8 });

    // Grand Central Town Plaza at (0, 0)
    const plazaRim = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.75, 0.08, 36), pinkRimMat);
    plazaRim.position.set(0, 0.02, 0);
    plazaRim.receiveShadow = true;
    addInkOutline(plazaRim, 0.04);
    this.group.add(plazaRim);

    const plazaInner = new THREE.Mesh(
      new THREE.CylinderGeometry(5.85, 5.85, 0.09, 36),
      creamStoneMat
    );
    plazaInner.position.set(0, 0.03, 0);
    plazaInner.receiveShadow = true;
    this.group.add(plazaInner);

    // Helper to lay storybook stepping stones along any segment (auto-skips river!)
    const stepGeo = new THREE.CylinderGeometry(1, 1.05, 0.07, 10);
    const addPathSegment = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      spacing = 1.65,
      radius = 0.78,
      useWarm = false
    ) => {
      const dist = Math.hypot(x1 - x0, z1 - z0);
      const count = Math.max(1, Math.floor(dist / spacing));
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const sx = THREE.MathUtils.lerp(x0, x1, t) + ((i % 2 === 0 ? 1 : -1) * 0.14);
        const sz = THREE.MathUtils.lerp(z0, z1, t);
        // Don't place paving stones inside the river channel
        if (Math.abs(sz - this.getRiverCenterZ(sx)) < this.riverHalfWidth + 1.2) continue;

        const stone = new THREE.Mesh(stepGeo, useWarm ? warmCobbleMat : creamStoneMat);
        const r = radius * (0.92 + ((i * 37) % 10) * 0.015);
        stone.scale.set(r, 1, r * 0.88);
        stone.position.set(sx, this.getSurfaceY(sx, sz) + 0.02, sz);
        stone.rotation.y = (sx + sz) * 0.65;
        stone.receiveShadow = true;
        addInkOutline(stone, 0.038);
        this.group.add(stone);
      }
    };

    // Main East-West Town Avenue (West Shopping District <-> Central Plaza <-> East Museum/Windmill)
    addPathSegment(-28, 0, -7.2, 0, 1.75, 0.85, false);
    addPathSegment(7.2, 0, 28, 0, 1.75, 0.85, false);

    // North Avenue to Town Hall & Residential District (Zhubao's House & Neighbors)
    addPathSegment(0, -7.0, 0, -10.5, 1.5, 0.82, false);
    addPathSegment(-14, 0, -14, -18.5, 1.8, 0.74, true);
    addPathSegment(14, 0, 14, -18.5, 1.8, 0.74, true);
    addPathSegment(-14, -18.5, 14, -18.5, 1.8, 0.74, true);

    // North-South Roads crossing West Bridge (-14) & East Bridge (+14) down to South Coast
    addPathSegment(-14, 1.5, -14, 24.5, 1.75, 0.78, true);
    addPathSegment(14, 1.5, 14, 24.5, 1.75, 0.78, true);

    // South Coastal Promenade linking West Bridge <-> Southern Pier <-> East Bridge <-> Lighthouse
    addPathSegment(-14, 24.5, 24, 24.5, 1.85, 0.76, false);
    addPathSegment(0, 25.0, 0, 35.5, 1.75, 0.76, false);
  }

  private buildBridges(): void {
    const plankMat = createToonMaterial({ color: 0xdda26d });
    const railMat = createToonMaterial({ color: 0xa66f43 });
    const postCapMat = createToonMaterial({ color: 0xffd166 });

    for (const b of this.bridges) {
      const bridgeGroup = new THREE.Group();
      bridgeGroup.position.set(b.x, 0, b.z);

      const plankCount = 13;
      const totalLen = b.halfLength * 2;
      const plankGeo = new THREE.BoxGeometry(b.halfWidth * 2, 0.16, 0.48);

      for (let i = 0; i < plankCount; i++) {
        const u = i / (plankCount - 1); // 0..1
        const lz = -b.halfLength + u * totalLen;
        const archY = Math.sin(u * Math.PI) * 0.62;
        const slope = Math.cos(u * Math.PI) * 0.28;

        const plank = new THREE.Mesh(plankGeo, plankMat);
        plank.position.set(0, archY, lz);
        plank.rotation.x = -slope;
        plank.castShadow = true;
        plank.receiveShadow = true;
        addInkOutline(plank, 0.032);
        bridgeGroup.add(plank);
      }

      // Bridge side posts & arched wooden handrails
      const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.05, 8);
      const capGeo = new THREE.SphereGeometry(0.14, 8, 6);
      const postSteps = [0, 0.25, 0.5, 0.75, 1];

      for (const side of [-1, 1]) {
        const sx = side * (b.halfWidth - 0.14);
        const railPoints: THREE.Vector3[] = [];
        for (const u of postSteps) {
          const lz = -b.halfLength + u * totalLen;
          const archY = Math.sin(u * Math.PI) * 0.62;

          const post = new THREE.Mesh(postGeo, railMat);
          post.position.set(sx, archY + 0.46, lz);
          post.castShadow = true;
          addInkOutline(post, 0.028);
          bridgeGroup.add(post);

          if (u === 0 || u === 1) {
            const cap = new THREE.Mesh(capGeo, postCapMat);
            cap.position.set(sx, archY + 1.02, lz);
            addInkOutline(cap, 0.025);
            bridgeGroup.add(cap);
          }

          railPoints.push(new THREE.Vector3(sx, archY + 0.88, lz));
        }

        // Connect rail posts with curved tube rail
        const curve = new THREE.CatmullRomCurve3(railPoints);
        const railGeo = new THREE.TubeGeometry(curve, 16, 0.075, 6, false);
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.castShadow = true;
        addInkOutline(rail, 0.025);
        bridgeGroup.add(rail);
      }

      this.group.add(bridgeGroup);
    }
  }

  private buildWoodenPier(): void {
    const pierGroup = new THREE.Group();
    const plankMat = createToonMaterial({ color: 0xd9a06c });
    const postMat = createToonMaterial({ color: 0xa66f43 });

    // Wooden pier extending south from beach edge (z = 36.2 to 44.5)
    const plankGeo = new THREE.BoxGeometry(3.4, 0.15, 0.52);
    for (let i = 0; i < 14; i++) {
      const plank = new THREE.Mesh(plankGeo, plankMat);
      plank.position.set(0, -0.14, 36.2 + i * 0.62);
      plank.castShadow = true;
      plank.receiveShadow = true;
      addInkOutline(plank, 0.032);
      pierGroup.add(plank);
    }

    const postGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.5, 8);
    for (const z of [37.4, 40.6, 44.0]) {
      for (const side of [-1.52, 1.52]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(side, -0.52, z);
        post.castShadow = true;
        addInkOutline(post, 0.035);
        pierGroup.add(post);
      }
    }

    this.group.add(pierGroup);
  }

  public getBridgeAt(x: number, z: number): BridgeSpec | null {
    for (const b of this.bridges) {
      if (Math.abs(x - b.x) <= b.halfWidth - 0.18 && Math.abs(z - b.z) <= b.halfLength + 0.15) {
        return b;
      }
    }
    return null;
  }

  public getSurfaceY(x: number, z: number): number {
    // 1. Walking across an arched bridge
    const bridge = this.getBridgeAt(x, z);
    if (bridge) {
      const u = THREE.MathUtils.clamp(
        (z - (bridge.z - bridge.halfLength)) / (bridge.halfLength * 2),
        0,
        1
      );
      return Math.sin(u * Math.PI) * 0.62 + 0.09;
    }

    // 2. Walking on southern wooden pier
    if (Math.abs(x) <= 1.65 && z >= 35.8 && z <= 44.4) {
      return -0.06;
    }

    // 3. Grassy plateau vs sandy beach transition
    const sdfGrass = this.signedDistRoundedRect(
      x,
      z,
      this.grassHalfW,
      this.grassHalfD,
      this.grassCornerRadius
    );
    if (sdfGrass <= 0) return 0;
    if (sdfGrass <= 0.7) {
      return THREE.MathUtils.lerp(0, -0.26, sdfGrass / 0.7);
    }
    return -0.26;
  }

  public isWalkable(x: number, z: number): boolean {
    // Allow walking onto the southern wooden pier
    if (Math.abs(x) <= 1.42 && z >= 35.4 && z <= 44.1) {
      return true;
    }

    // Must be inside beach perimeter
    const sdfBeach = this.signedDistRoundedRect(
      x,
      z,
      this.beachHalfW - 0.6,
      this.beachHalfD - 0.6,
      this.beachCornerRadius
    );
    if (sdfBeach > 0) return false;

    // Prevent walking into the river unless on one of the two arched bridges
    const riverDist = Math.abs(z - this.getRiverCenterZ(x));
    if (riverDist < this.riverHalfWidth + 0.35) {
      return this.getBridgeAt(x, z) !== null;
    }

    return true;
  }

  public update(elapsed: number, nightGlow: number, snowFactor: number): void {
    this.oceanMaterial.uniforms.uTime.value = elapsed;
    this.oceanMaterial.uniforms.uNightFactor.value = nightGlow;

    this.grassMaterial.color.copy(this.springGrassTint).lerp(this.snowGrassTint, snowFactor * 0.92);
    this.sandMaterial.color.copy(this.springSandTint).lerp(this.snowSandTint, snowFactor * 0.45);
  }
}
