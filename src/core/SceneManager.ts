import * as THREE from 'three';

export class SceneManager {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly cameraOffset = new THREE.Vector3(0, 14.5, 16.5);
  private readonly lookAtTarget = new THREE.Vector3(0, 0.8, 0);
  private readonly desiredCameraPos = new THREE.Vector3();
  private readonly desiredLookAt = new THREE.Vector3();
  private zoomFactor = 1.0;
  private targetZoomFactor = 1.0;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 260);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.lookAtTarget);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    container.appendChild(this.renderer.domElement);

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: true });
  }

  private handleResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleWheel = (event: WheelEvent): void => {
    const delta = Math.sign(event.deltaY) * 0.08;
    this.targetZoomFactor = THREE.MathUtils.clamp(this.targetZoomFactor + delta, 0.65, 1.45);
  };

  public updateCamera(targetPos: THREE.Vector3, dt: number): void {
    const smooth = 1 - Math.exp(-6.5 * dt);
    this.zoomFactor = THREE.MathUtils.lerp(this.zoomFactor, this.targetZoomFactor, smooth);

    this.desiredCameraPos.set(
      targetPos.x + this.cameraOffset.x * this.zoomFactor,
      targetPos.y + this.cameraOffset.y * this.zoomFactor,
      targetPos.z + this.cameraOffset.z * this.zoomFactor
    );

    this.desiredLookAt.set(targetPos.x, targetPos.y + 1.1, targetPos.z - 0.6);

    this.camera.position.lerp(this.desiredCameraPos, smooth);
    this.lookAtTarget.lerp(this.desiredLookAt, smooth);
    this.camera.lookAt(this.lookAtTarget);
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.dispose();
  }
}
