import * as THREE from 'three';

export class SceneManager {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;

  private readonly cameraOffset = new THREE.Vector3(0, 15.8, 18.2);
  private readonly lookAtTarget = new THREE.Vector3(0, 0.8, 0);
  private readonly desiredCameraPos = new THREE.Vector3();
  private readonly desiredLookAt = new THREE.Vector3();
  private zoomFactor = 1.0;
  private targetZoomFactor = 1.0;
  private pinchStartDist: number | null = null;
  private pinchStartZoom = 1.0;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 340);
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
    this.renderer.domElement.addEventListener('touchstart', this.handleTouchStart, {
      passive: false,
    });
    this.renderer.domElement.addEventListener('touchmove', this.handleTouchMove, {
      passive: false,
    });
    this.renderer.domElement.addEventListener('touchend', this.handleTouchEnd);
    this.renderer.domElement.addEventListener('touchcancel', this.handleTouchEnd);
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

  private getPinchDistance(touches: TouchList): number {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  private handleTouchStart = (event: TouchEvent): void => {
    if (event.touches.length === 2) {
      event.preventDefault();
      this.pinchStartDist = this.getPinchDistance(event.touches);
      this.pinchStartZoom = this.targetZoomFactor;
    }
  };

  private handleTouchMove = (event: TouchEvent): void => {
    if (event.touches.length === 2 && this.pinchStartDist !== null && this.pinchStartDist > 0) {
      event.preventDefault();
      const dist = this.getPinchDistance(event.touches);
      const scale = this.pinchStartDist / Math.max(dist, 1);
      this.targetZoomFactor = THREE.MathUtils.clamp(this.pinchStartZoom * scale, 0.65, 1.5);
    }
  };

  private handleTouchEnd = (event: TouchEvent): void => {
    if (event.touches.length < 2) {
      this.pinchStartDist = null;
    }
  };

  public updateCamera(targetPos: THREE.Vector3, dt: number): void {
    const smooth = 1 - Math.exp(-6.5 * dt);
    this.zoomFactor = THREE.MathUtils.lerp(this.zoomFactor, this.targetZoomFactor, smooth);

    // Pull camera back gently on narrow portrait phones so the town stays spacious
    const aspect = this.camera.aspect;
    const portraitBoost = aspect < 0.85 ? THREE.MathUtils.clamp(0.88 / Math.max(aspect, 0.45), 1.0, 1.36) : 1.0;
    const effectiveZoom = this.zoomFactor * portraitBoost;

    this.desiredCameraPos.set(
      targetPos.x + this.cameraOffset.x * effectiveZoom,
      targetPos.y + this.cameraOffset.y * effectiveZoom,
      targetPos.z + this.cameraOffset.z * effectiveZoom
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
    this.renderer.domElement.removeEventListener('touchstart', this.handleTouchStart);
    this.renderer.domElement.removeEventListener('touchmove', this.handleTouchMove);
    this.renderer.domElement.removeEventListener('touchend', this.handleTouchEnd);
    this.renderer.domElement.removeEventListener('touchcancel', this.handleTouchEnd);
    this.renderer.dispose();
  }
}
