import * as THREE from 'three';
import { TimeOfDay, WeatherType } from '../types';
import { addInkOutline, createToonMaterial } from './IllustrationStyle';

interface AtmospherePreset {
  skyTop: THREE.Color;
  skyBottom: THREE.Color;
  fogColor: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPosition: THREE.Vector3;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  nightGlow: number;
  starOpacity: number;
  cloudColor: THREE.Color;
}

const PRESETS: Record<TimeOfDay, AtmospherePreset> = {
  day: {
    skyTop: new THREE.Color(0x7ac8f8),
    skyBottom: new THREE.Color(0xfff4e2),
    fogColor: new THREE.Color(0xecfbff),
    sunColor: new THREE.Color(0xfff9ea),
    sunIntensity: 1.55,
    sunPosition: new THREE.Vector3(24, 34, 20),
    hemiSky: new THREE.Color(0xfff4e8),
    hemiGround: new THREE.Color(0x9ac683),
    hemiIntensity: 1.18,
    nightGlow: 0.0,
    starOpacity: 0.0,
    cloudColor: new THREE.Color(0xfffdf9),
  },
  sunset: {
    skyTop: new THREE.Color(0x7a6ca8),
    skyBottom: new THREE.Color(0xffb899),
    fogColor: new THREE.Color(0xffccb2),
    sunColor: new THREE.Color(0xffa96e),
    sunIntensity: 1.45,
    sunPosition: new THREE.Vector3(-34, 15, 16),
    hemiSky: new THREE.Color(0xffcfb0),
    hemiGround: new THREE.Color(0x8a6d68),
    hemiIntensity: 1.0,
    nightGlow: 0.65,
    starOpacity: 0.28,
    cloudColor: new THREE.Color(0xffe0cc),
  },
  night: {
    skyTop: new THREE.Color(0x18254a),
    skyBottom: new THREE.Color(0x364f82),
    fogColor: new THREE.Color(0x2b406c),
    sunColor: new THREE.Color(0xadcfff),
    sunIntensity: 0.68,
    sunPosition: new THREE.Vector3(-18, 28, -16),
    hemiSky: new THREE.Color(0x6988bd),
    hemiGround: new THREE.Color(0x2f3f59),
    hemiIntensity: 0.72,
    nightGlow: 1.0,
    starOpacity: 0.96,
    cloudColor: new THREE.Color(0x768fb8),
  },
};

export class EnvironmentSystem {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly fog: THREE.FogExp2;

  private readonly skyMaterial: THREE.ShaderMaterial;
  private readonly starsMaterial: THREE.PointsMaterial;
  private readonly cloudsGroup: THREE.Group;
  private readonly cloudMaterial: THREE.MeshToonMaterial;
  private readonly cloudItems: { mesh: THREE.Group; speed: number; baseY: number; phase: number }[] = [];

  private currentTime: TimeOfDay = 'day';
  private currentWeather: WeatherType = 'clear';

  private readonly curSkyTop = PRESETS.day.skyTop.clone();
  private readonly curSkyBottom = PRESETS.day.skyBottom.clone();
  private readonly curFogColor = PRESETS.day.fogColor.clone();
  private readonly curSunColor = PRESETS.day.sunColor.clone();
  private readonly curSunPos = PRESETS.day.sunPosition.clone();
  private readonly curHemiSky = PRESETS.day.hemiSky.clone();
  private readonly curHemiGround = PRESETS.day.hemiGround.clone();
  private readonly curCloudColor = PRESETS.day.cloudColor.clone();

  private curSunIntensity = PRESETS.day.sunIntensity;
  private curHemiIntensity = PRESETS.day.hemiIntensity;
  private curNightGlow = PRESETS.day.nightGlow;
  private curStarOpacity = PRESETS.day.starOpacity;
  private curFogDensity = 0.0046;

  private readonly tmpColorA = new THREE.Color();
  private readonly tmpColorB = new THREE.Color();
  private readonly tmpColorC = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.fog = new THREE.FogExp2(PRESETS.day.fogColor.getHex(), this.curFogDensity);
    scene.fog = this.fog;

    const skyGeo = new THREE.SphereGeometry(180, 32, 24);
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: this.curSkyTop.clone() },
        uBottomColor: { value: this.curSkyBottom.clone() },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uBottomColor;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          float t = clamp(pow(max(h, 0.0), 0.55), 0.0, 1.0);
          vec3 col = mix(uBottomColor, uTopColor, t);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, this.skyMaterial));

    // Twinkling storybook stars
    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 155;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi) + 8;
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starsMaterial = new THREE.PointsMaterial({
      color: 0xfff5c0,
      size: 2.0,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    scene.add(new THREE.Points(starGeo, this.starsMaterial));

    this.sunLight = new THREE.DirectionalLight(PRESETS.day.sunColor, PRESETS.day.sunIntensity);
    this.sunLight.position.copy(PRESETS.day.sunPosition);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 130;
    const shadowBound = 36;
    this.sunLight.shadow.camera.left = -shadowBound;
    this.sunLight.shadow.camera.right = shadowBound;
    this.sunLight.shadow.camera.top = shadowBound;
    this.sunLight.shadow.camera.bottom = -shadowBound;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(
      PRESETS.day.hemiSky,
      PRESETS.day.hemiGround,
      PRESETS.day.hemiIntensity
    );
    scene.add(this.hemiLight);

    // Outlined storybook clouds (stay high in sky un-curved)
    this.cloudsGroup = new THREE.Group();
    this.cloudMaterial = createToonMaterial({ color: PRESETS.day.cloudColor }, false);
    this.createClouds();
    scene.add(this.cloudsGroup);
  }

  private createClouds(): void {
    const puffGeo = new THREE.SphereGeometry(1, 12, 10);
    for (let i = 0; i < 10; i++) {
      const cloud = new THREE.Group();
      const puffCount = 3 + (i % 3);
      for (let j = 0; j < puffCount; j++) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMaterial);
        const rx = (j - (puffCount - 1) * 0.5) * 2.0;
        const ry = j === Math.floor(puffCount / 2) ? 0.5 : 0;
        const rz = (Math.random() - 0.5) * 0.9;
        const scale = 1.45 + (j === Math.floor(puffCount / 2) ? 0.78 : Math.random() * 0.4);
        puff.position.set(rx, ry, rz);
        puff.scale.set(scale * 1.2, scale * 0.85, scale);
        addInkOutline(puff, 0.06, 0x6f574b, false);
        cloud.add(puff);
      }
      const x = -85 + i * 18 + (Math.random() - 0.5) * 8;
      const y = 24 + Math.random() * 8;
      const z = -65 + (Math.random() - 0.5) * 70;
      cloud.position.set(x, y, z);
      this.cloudsGroup.add(cloud);
      this.cloudItems.push({
        mesh: cloud,
        speed: 0.42 + Math.random() * 0.4,
        baseY: y,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public setTimeOfDay(time: TimeOfDay): void {
    this.currentTime = time;
  }

  public setWeather(weather: WeatherType): void {
    this.currentWeather = weather;
  }

  public getTimeOfDay(): TimeOfDay {
    return this.currentTime;
  }

  public getWeather(): WeatherType {
    return this.currentWeather;
  }

  public getNightGlow(): number {
    return this.curNightGlow;
  }

  public update(dt: number, elapsed: number, focusPos: THREE.Vector3): void {
    const preset = PRESETS[this.currentTime];
    const smooth = 1 - Math.exp(-3.2 * dt);

    const targetSkyTop = this.tmpColorA.copy(preset.skyTop);
    const targetSkyBottom = this.tmpColorB.copy(preset.skyBottom);
    const targetFog = this.tmpColorC.copy(preset.fogColor);

    let sunMultiplier = 1.0;
    let targetFogDensity = 0.0046;
    let starMultiplier = 1.0;

    if (this.currentWeather === 'rain') {
      const overcastTop = this.currentTime === 'night' ? 0x162038 : 0x6e859c;
      const overcastBottom = this.currentTime === 'night' ? 0x2a3b57 : 0xb2c3cf;
      targetSkyTop.lerp(new THREE.Color(overcastTop), 0.58);
      targetSkyBottom.lerp(new THREE.Color(overcastBottom), 0.58);
      targetFog.lerp(new THREE.Color(overcastBottom), 0.62);
      sunMultiplier = 0.62;
      targetFogDensity = 0.013;
      starMultiplier = 0.15;
    } else if (this.currentWeather === 'snow') {
      const winterTop = this.currentTime === 'night' ? 0x1e2e52 : 0x9fc6e5;
      const winterBottom = this.currentTime === 'night' ? 0x364d75 : 0xf4f8fc;
      targetSkyTop.lerp(new THREE.Color(winterTop), 0.42);
      targetSkyBottom.lerp(new THREE.Color(winterBottom), 0.5);
      targetFog.lerp(new THREE.Color(winterBottom), 0.55);
      sunMultiplier = 0.85;
      targetFogDensity = 0.0115;
      starMultiplier = 0.5;
    }

    this.curSkyTop.lerp(targetSkyTop, smooth);
    this.curSkyBottom.lerp(targetSkyBottom, smooth);
    this.curFogColor.lerp(targetFog, smooth);
    this.curSunColor.lerp(preset.sunColor, smooth);
    this.curSunPos.lerp(preset.sunPosition, smooth);
    this.curHemiSky.lerp(preset.hemiSky, smooth);
    this.curHemiGround.lerp(preset.hemiGround, smooth);

    const cloudTarget = preset.cloudColor.clone();
    if (this.currentWeather === 'rain') {
      cloudTarget.lerp(new THREE.Color(0x8899a8), 0.55);
    }
    this.curCloudColor.lerp(cloudTarget, smooth);

    this.curSunIntensity = THREE.MathUtils.lerp(
      this.curSunIntensity,
      preset.sunIntensity * sunMultiplier,
      smooth
    );
    this.curHemiIntensity = THREE.MathUtils.lerp(
      this.curHemiIntensity,
      preset.hemiIntensity * (this.currentWeather === 'rain' ? 0.92 : 1.0),
      smooth
    );
    this.curNightGlow = THREE.MathUtils.lerp(this.curNightGlow, preset.nightGlow, smooth);
    this.curStarOpacity = THREE.MathUtils.lerp(
      this.curStarOpacity,
      preset.starOpacity * starMultiplier,
      smooth
    );
    this.curFogDensity = THREE.MathUtils.lerp(this.curFogDensity, targetFogDensity, smooth);

    this.skyMaterial.uniforms.uTopColor.value.copy(this.curSkyTop);
    this.skyMaterial.uniforms.uBottomColor.value.copy(this.curSkyBottom);
    this.fog.color.copy(this.curFogColor);
    this.fog.density = this.curFogDensity;

    this.sunLight.color.copy(this.curSunColor);
    this.sunLight.intensity = this.curSunIntensity;
    this.sunLight.position.set(
      focusPos.x + this.curSunPos.x,
      this.curSunPos.y,
      focusPos.z + this.curSunPos.z
    );
    this.sunLight.target.position.set(focusPos.x, 0, focusPos.z);
    this.sunLight.target.updateMatrixWorld();

    this.hemiLight.color.copy(this.curHemiSky);
    this.hemiLight.groundColor.copy(this.curHemiGround);
    this.hemiLight.intensity = this.curHemiIntensity;

    this.starsMaterial.opacity = this.curStarOpacity * (0.85 + 0.15 * Math.sin(elapsed * 2.2));
    this.cloudMaterial.color.copy(this.curCloudColor);

    for (const item of this.cloudItems) {
      item.mesh.position.x += item.speed * dt;
      item.mesh.position.y = item.baseY + Math.sin(elapsed * 0.5 + item.phase) * 0.35;
      if (item.mesh.position.x > 95) {
        item.mesh.position.x = -95;
      }
    }
  }
}
