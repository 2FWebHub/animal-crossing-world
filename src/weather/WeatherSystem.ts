import * as THREE from 'three';
import { createCurvedBasicMaterial } from '../core/IllustrationStyle';
import { WeatherType } from '../types';
import { IslandTerrain } from '../world/IslandTerrain';

interface RainRipple {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

function createSoftCircleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.55, 'rgba(245, 250, 255, 0.85)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export class WeatherSystem {
  public readonly group = new THREE.Group();

  private weather: WeatherType = 'clear';
  private snowFactor = 0;

  // Rain streaks (LineSegments)
  private readonly rainCount = 850;
  private readonly rainSpan = 40;
  private readonly rainHeight = 22;
  private readonly rainBaseOffsets: Float32Array;
  private readonly rainSpeeds: Float32Array;
  private readonly rainPositions: Float32Array;
  private readonly rainGeo: THREE.BufferGeometry;
  private readonly rainMat: THREE.LineBasicMaterial;
  private readonly rainLines: THREE.LineSegments;

  // Rain ground ripples
  private readonly ripples: RainRipple[] = [];
  private readonly rippleGeo = new THREE.RingGeometry(0.08, 0.14, 16);
  private rippleSpawnTimer = 0;

  // Snowflakes (Points)
  private readonly snowCount = 720;
  private readonly snowSpan = 42;
  private readonly snowHeight = 22;
  private readonly snowOffsets: Float32Array;
  private readonly snowSeeds: Float32Array;
  private readonly snowPositions: Float32Array;
  private readonly snowGeo: THREE.BufferGeometry;
  private readonly snowMat: THREE.PointsMaterial;
  private readonly snowPoints: THREE.Points;

  // Clear-day floating sunlit motes
  private readonly moteCount = 65;
  private readonly moteOffsets: Float32Array;
  private readonly motePositions: Float32Array;
  private readonly moteGeo: THREE.BufferGeometry;
  private readonly moteMat: THREE.PointsMaterial;
  private readonly motePoints: THREE.Points;

  constructor(scene: THREE.Scene) {
    this.rippleGeo.rotateX(-Math.PI / 2);

    // 1. Setup Rain Streaks
    this.rainBaseOffsets = new Float32Array(this.rainCount * 3);
    this.rainSpeeds = new Float32Array(this.rainCount);
    this.rainPositions = new Float32Array(this.rainCount * 6);

    for (let i = 0; i < this.rainCount; i++) {
      this.rainBaseOffsets[i * 3] = (Math.random() - 0.5) * this.rainSpan;
      this.rainBaseOffsets[i * 3 + 1] = Math.random() * this.rainHeight;
      this.rainBaseOffsets[i * 3 + 2] = (Math.random() - 0.5) * this.rainSpan;
      this.rainSpeeds[i] = 19 + Math.random() * 8;
    }

    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.group.add(this.rainLines);

    // 2. Setup Snowflakes
    const softTex = createSoftCircleTexture();
    this.snowOffsets = new Float32Array(this.snowCount * 3);
    this.snowSeeds = new Float32Array(this.snowCount);
    this.snowPositions = new Float32Array(this.snowCount * 3);

    for (let i = 0; i < this.snowCount; i++) {
      this.snowOffsets[i * 3] = (Math.random() - 0.5) * this.snowSpan;
      this.snowOffsets[i * 3 + 1] = Math.random() * this.snowHeight;
      this.snowOffsets[i * 3 + 2] = (Math.random() - 0.5) * this.snowSpan;
      this.snowSeeds[i] = Math.random() * Math.PI * 2;
    }

    this.snowGeo = new THREE.BufferGeometry();
    this.snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: softTex,
      size: 0.34,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.snowPoints = new THREE.Points(this.snowGeo, this.snowMat);
    this.snowPoints.frustumCulled = false;
    this.group.add(this.snowPoints);

    // 3. Setup Clear-day Sunlit Motes
    this.moteOffsets = new Float32Array(this.moteCount * 3);
    this.motePositions = new Float32Array(this.moteCount * 3);
    for (let i = 0; i < this.moteCount; i++) {
      this.moteOffsets[i * 3] = (Math.random() - 0.5) * 30;
      this.moteOffsets[i * 3 + 1] = 0.6 + Math.random() * 6.5;
      this.moteOffsets[i * 3 + 2] = (Math.random() - 0.5) * 26;
    }
    this.moteGeo = new THREE.BufferGeometry();
    this.moteGeo.setAttribute('position', new THREE.BufferAttribute(this.motePositions, 3));
    this.moteMat = new THREE.PointsMaterial({
      color: 0xfff8c9,
      map: softTex,
      size: 0.22,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.motePoints = new THREE.Points(this.moteGeo, this.moteMat);
    this.motePoints.frustumCulled = false;
    this.group.add(this.motePoints);

    scene.add(this.group);
  }

  public setWeather(weather: WeatherType): void {
    this.weather = weather;
  }

  public getWeather(): WeatherType {
    return this.weather;
  }

  /**
   * 0 = spring lush island, 1 = cozy winter snow-dusted island
   */
  public getSnowFactor(): number {
    return this.snowFactor;
  }

  private spawnRipple(center: THREE.Vector3, terrain: IslandTerrain): void {
    const rx = center.x + (Math.random() - 0.5) * 26;
    const rz = center.z + (Math.random() - 0.5) * 24;
    const ry = terrain.isWalkable(rx, rz) ? terrain.getSurfaceY(rx, rz) + 0.04 : -0.62;

    const mat = createCurvedBasicMaterial({
      color: 0xdff4ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.rippleGeo, mat);
    mesh.position.set(rx, ry, rz);
    mesh.scale.setScalar(0.4);
    this.group.add(mesh);

    this.ripples.push({
      mesh,
      age: 0,
      maxAge: 0.48 + Math.random() * 0.22,
    });
  }

  public update(
    dt: number,
    elapsed: number,
    centerPos: THREE.Vector3,
    terrain: IslandTerrain
  ): void {
    const fadeSpeed = Math.min(1, dt * 4.0);

    // Smooth opacity transitions
    const targetRainOp = this.weather === 'rain' ? 0.58 : 0;
    const targetSnowOp = this.weather === 'snow' ? 0.92 : 0;
    const targetMoteOp = this.weather === 'clear' ? 0.65 : 0;

    this.rainMat.opacity = THREE.MathUtils.lerp(this.rainMat.opacity, targetRainOp, fadeSpeed);
    this.snowMat.opacity = THREE.MathUtils.lerp(this.snowMat.opacity, targetSnowOp, fadeSpeed);
    this.moteMat.opacity = THREE.MathUtils.lerp(this.moteMat.opacity, targetMoteOp, fadeSpeed);

    // Gradual cozy snow accumulation / melting
    const targetSnowCover = this.weather === 'snow' ? 1 : 0;
    this.snowFactor = THREE.MathUtils.lerp(this.snowFactor, targetSnowCover, Math.min(1, dt * 0.85));

    // Update Rain Streaks
    this.rainLines.visible = this.rainMat.opacity > 0.01;
    if (this.rainLines.visible) {
      const windX = -2.4;
      const streakLen = 0.72;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 3;
        this.rainBaseOffsets[idx] += windX * dt;
        this.rainBaseOffsets[idx + 1] -= this.rainSpeeds[i] * dt;

        if (this.rainBaseOffsets[idx + 1] < 0) {
          this.rainBaseOffsets[idx + 1] += this.rainHeight;
          this.rainBaseOffsets[idx] = (Math.random() - 0.5) * this.rainSpan;
          this.rainBaseOffsets[idx + 2] = (Math.random() - 0.5) * this.rainSpan;
        }

        const x = centerPos.x + this.rainBaseOffsets[idx];
        const y = this.rainBaseOffsets[idx + 1];
        const z = centerPos.z + this.rainBaseOffsets[idx + 2];

        const p = i * 6;
        this.rainPositions[p] = x;
        this.rainPositions[p + 1] = y;
        this.rainPositions[p + 2] = z;
        this.rainPositions[p + 3] = x - windX * 0.032;
        this.rainPositions[p + 4] = y + streakLen;
        this.rainPositions[p + 5] = z;
      }
      this.rainGeo.attributes.position.needsUpdate = true;
    }

    // Spawn rain ripples when raining
    if (this.weather === 'rain') {
      this.rippleSpawnTimer += dt;
      while (this.rippleSpawnTimer >= 0.035) {
        this.rippleSpawnTimer -= 0.035;
        if (this.ripples.length < 48) {
          this.spawnRipple(centerPos, terrain);
        }
      }
    }

    // Animate existing rain ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const progress = r.age / r.maxAge;
      r.mesh.scale.setScalar(0.4 + progress * 2.4);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.52;
    }

    // Update Snowflakes
    this.snowPoints.visible = this.snowMat.opacity > 0.01;
    if (this.snowPoints.visible) {
      for (let i = 0; i < this.snowCount; i++) {
        const idx = i * 3;
        const seed = this.snowSeeds[i];
        this.snowOffsets[idx + 1] -= (1.55 + (seed % 1.0) * 1.1) * dt;
        this.snowOffsets[idx] += Math.sin(elapsed * 1.1 + seed) * 0.65 * dt;
        this.snowOffsets[idx + 2] += Math.cos(elapsed * 0.9 + seed) * 0.45 * dt;

        if (this.snowOffsets[idx + 1] < 0) {
          this.snowOffsets[idx + 1] += this.snowHeight;
          this.snowOffsets[idx] = (Math.random() - 0.5) * this.snowSpan;
          this.snowOffsets[idx + 2] = (Math.random() - 0.5) * this.snowSpan;
        }

        this.snowPositions[idx] = centerPos.x + this.snowOffsets[idx];
        this.snowPositions[idx + 1] = this.snowOffsets[idx + 1];
        this.snowPositions[idx + 2] = centerPos.z + this.snowOffsets[idx + 2];
      }
      this.snowGeo.attributes.position.needsUpdate = true;
    }

    // Update Clear-Day Motes (centered around player across 5x map)
    this.motePoints.visible = this.moteMat.opacity > 0.01;
    if (this.motePoints.visible) {
      for (let i = 0; i < this.moteCount; i++) {
        const idx = i * 3;
        const ox = this.moteOffsets[idx];
        const oy = this.moteOffsets[idx + 1];
        const oz = this.moteOffsets[idx + 2];
        this.motePositions[idx] = centerPos.x + ox + Math.sin(elapsed * 0.4 + i) * 0.9;
        this.motePositions[idx + 1] = oy + Math.sin(elapsed * 0.7 + i * 1.3) * 0.35;
        this.motePositions[idx + 2] = centerPos.z + oz + Math.cos(elapsed * 0.35 + i) * 0.9;
      }
      this.moteGeo.attributes.position.needsUpdate = true;
    }
  }
}
