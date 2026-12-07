import {
  FruitInventory,
  InteractionPrompt,
  MapLandmark,
  TimeOfDay,
  WeatherType,
} from '../types';
import { IslandTerrain } from '../world/IslandTerrain';

export interface StickerPreset {
  file: string;
  label: string;
}

export const ZHUBAO_STICKERS: StickerPreset[] = [
  { file: '01.png', label: '早安安' },
  { file: '03.png', label: '好喔' },
  { file: '05.png', label: '等我一下' },
  { file: '08.png', label: '先不要' },
  { file: '15.png', label: '你最好是' },
  { file: '02.png', label: '晚安啦' },
];

export interface HudCallbacks {
  onSelectTime: (time: TimeOfDay) => void;
  onSelectWeather: (weather: WeatherType) => void;
  onSelectSticker: (file: string, label: string) => void;
  onTriggerInteract: () => void;
  onTriggerEmote: () => void;
  onVirtualMove: (x: number, z: number) => void;
  onVirtualRunChange: (running: boolean) => void;
}

const EYE_OPEN_SVG = `
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
`;

const EYE_OFF_SVG = `
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M17.94 17.94A10.6 10.6 0 0 1 12 19.5C5.8 19.5 2 12 2 12a18.2 18.2 0 0 1 5.06-5.94" />
    <path d="M9.9 5.24A9.8 9.8 0 0 1 12 4.5c6.2 0 10 7.5 10 7.5a18.3 18.3 0 0 1-2.55 3.64" />
    <path d="M14.12 14.12a3 3 0 0 1-4.24-4.24" />
    <line x1="3" y1="3" x2="21" y2="21" />
  </svg>
`;

const SLIDERS_SVG = `
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
    <circle cx="9" cy="6" r="2" fill="currentColor" />
    <circle cx="15" cy="12" r="2" fill="currentColor" />
    <circle cx="10" cy="18" r="2" fill="currentColor" />
  </svg>
`;

function getDistrictLabel(x: number, z: number): string {
  if (z > 16) {
    if (x > 20) return '🗼 東南燈塔海岸';
    if (Math.abs(x) < 6 && z > 33) return '⚓ 南岸木棧道碼頭';
    return '🏖️ 南岸海濱步道';
  }
  if (z < -17) {
    if (Math.abs(x) < 8) return '🏠 豬寶的家（北區住宅）';
    return '🏡 北區鄰居住宅';
  }
  if (x < -16) return '🏪 西區商店街＆麵包咖啡屋';
  if (x > 16) return '🦉 東區博物館＆風車公園';
  return '⛲ 中央噴水廣場＆服務處';
}

export class HudManager {
  private readonly root: HTMLDivElement;
  private readonly appleCountEl: HTMLSpanElement;
  private readonly orangeCountEl: HTMLSpanElement;
  private readonly peachCountEl: HTMLSpanElement;
  private readonly districtEl: HTMLSpanElement;
  private readonly promptEl: HTMLButtonElement;
  private readonly toastEl: HTMLDivElement;
  private readonly miniMapCanvas: HTMLCanvasElement;
  private readonly miniMapCtx: CanvasRenderingContext2D;
  private readonly hudToggleBtn: HTMLButtonElement;
  private readonly mobileMenuBtn: HTMLButtonElement;
  private readonly controlsStackEl: HTMLDivElement;
  private readonly joystickBaseEl: HTMLDivElement;
  private readonly joystickKnobEl: HTMLDivElement;
  private readonly touchInteractBtn: HTMLButtonElement;
  private readonly touchInteractEmojiEl: HTMLSpanElement;
  private readonly touchInteractBadgeEl: HTMLDivElement;
  private readonly touchRunBtn: HTMLButtonElement;
  private readonly touchEmoteBtn: HTMLButtonElement;
  private readonly timeButtons = new Map<TimeOfDay, HTMLButtonElement>();
  private readonly weatherButtons = new Map<WeatherType, HTMLButtonElement>();
  private readonly callbacks: HudCallbacks;

  private toastTimeout: number | null = null;
  private lastDistrict = '';
  private hudHidden = false;
  private mobileMenuOpen = false;
  private virtualRunActive = false;
  private joystickPointerId: number | null = null;
  private readonly joystickMaxRadius = 42;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.className = 'ac-hud';

    const stickerButtonsHtml = ZHUBAO_STICKERS.map(
      (s) => `
        <button type="button" class="ac-sticker-btn" data-sticker="${s.file}" data-label="${s.label}" title="發送貼圖：${s.label}">
          <img src="./stickers/${s.file}" alt="${s.label}" />
        </button>
      `
    ).join('');

    this.root.innerHTML = `
      <div class="ac-top-bar">
        <div class="ac-left-stack ac-hideable">
          <div class="ac-card ac-brand">
            <div class="ac-title-row">
              <div class="ac-avatar-frame">
                <img src="./stickers/main.png" alt="豬寶頭像" class="ac-avatar" />
              </div>
              <div>
                <h1>豬寶的小鎮物語</h1>
                <p class="ac-subtitle">環繞地球 · 繪本插畫風</p>
              </div>
            </div>
            <div class="ac-basket" title="已採收的水果">
              <span class="ac-fruit-pill">🍎 <strong data-fruit="apple">0</strong></span>
              <span class="ac-fruit-pill">🍊 <strong data-fruit="orange">0</strong></span>
              <span class="ac-fruit-pill">🍑 <strong data-fruit="peach">0</strong></span>
            </div>
          </div>

          <div class="ac-card ac-district-pill">
            <span data-district>⛲ 中央噴水廣場＆服務處</span>
          </div>
        </div>

        <div class="ac-right-column">
          <div class="ac-right-toolbar">
            <button
              type="button"
              class="ac-card ac-tool-btn ac-mobile-menu-btn ac-hideable"
              aria-expanded="false"
              aria-label="開啟時段與天氣選單"
              title="時段、天氣與貼圖"
            >
              ${SLIDERS_SVG}
              <span>選單</span>
            </button>

            <button
              type="button"
              class="ac-card ac-tool-btn ac-hud-toggle"
              aria-pressed="false"
              aria-label="隱藏介面"
              title="隱藏介面 (H)"
            >
              <span class="ac-hud-toggle-icon">${EYE_OFF_SVG}</span>
              <span class="ac-hud-toggle-label">隱藏介面</span>
            </button>
          </div>

          <div class="ac-controls-stack ac-hideable">
            <div class="ac-card ac-pill-group" role="group" aria-label="時間切換">
              <span class="ac-group-label">時段</span>
              <button type="button" class="ac-btn active" data-time="day">☀️ 白天</button>
              <button type="button" class="ac-btn" data-time="sunset">🌅 黃昏</button>
              <button type="button" class="ac-btn" data-time="night">🌙 夜晚</button>
            </div>
            <div class="ac-card ac-pill-group" role="group" aria-label="天氣切換">
              <span class="ac-group-label">天氣</span>
              <button type="button" class="ac-btn active" data-weather="clear">🌤️ 晴天</button>
              <button type="button" class="ac-btn" data-weather="rain">🌧️ 下雨</button>
              <button type="button" class="ac-btn" data-weather="snow">❄️ 下雪</button>
            </div>
            <div class="ac-card ac-sticker-bar" role="group" aria-label="豬寶貼圖表情">
              <span class="ac-group-label">貼圖</span>
              ${stickerButtonsHtml}
            </div>
          </div>
        </div>
      </div>

      <div class="ac-toast ac-hideable" aria-live="polite"></div>

      <div class="ac-bottom-bar ac-hideable">
        <div class="ac-bottom-left">
          <div class="ac-card ac-minimap-card" title="豬寶小鎮地圖">
            <canvas class="ac-minimap" width="168" height="140"></canvas>
          </div>

          <div class="ac-card ac-help">
            <span><kbd>WASD</kbd>/<kbd>↑↓←→</kbd> 移動</span>
            <span><kbd>Shift</kbd> 跑步</span>
            <span><kbd>Space</kbd>/<kbd>E</kbd> 搖樹撿果</span>
            <span><kbd>F</kbd> 貼圖</span>
            <span><kbd>H</kbd> 隱藏介面</span>
          </div>
        </div>

        <button type="button" class="ac-prompt hidden"></button>
      </div>

      <div class="ac-touch-controls ac-hideable" aria-label="手機觸控操作區">
        <div class="ac-joystick-base" role="slider" aria-label="移動搖桿" aria-valuetext="置中">
          <span class="ac-joy-dot ac-joy-dot-n"></span>
          <span class="ac-joy-dot ac-joy-dot-s"></span>
          <span class="ac-joy-dot ac-joy-dot-w"></span>
          <span class="ac-joy-dot ac-joy-dot-e"></span>
          <div class="ac-joystick-knob"></div>
        </div>

        <div class="ac-touch-actions">
          <div class="ac-touch-interact-badge hidden"></div>
          <div class="ac-touch-btn-grid">
            <button type="button" class="ac-touch-btn ac-touch-btn-emote" aria-label="發送豬寶貼圖">
              <img src="./stickers/main.png" alt="" />
              <span>貼圖</span>
            </button>
            <button type="button" class="ac-touch-btn ac-touch-btn-run" aria-pressed="false" aria-label="切換跑步">
              <span class="ac-touch-icon">🏃</span>
              <span>跑步</span>
            </button>
            <button type="button" class="ac-touch-btn ac-touch-btn-interact" aria-label="互動">
              <span class="ac-touch-interact-emoji">✋</span>
              <span>互動</span>
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(this.root);

    this.appleCountEl = this.root.querySelector('[data-fruit="apple"]')!;
    this.orangeCountEl = this.root.querySelector('[data-fruit="orange"]')!;
    this.peachCountEl = this.root.querySelector('[data-fruit="peach"]')!;
    this.districtEl = this.root.querySelector('[data-district]')!;
    this.promptEl = this.root.querySelector('.ac-prompt')!;
    this.toastEl = this.root.querySelector('.ac-toast')!;
    this.miniMapCanvas = this.root.querySelector('.ac-minimap')!;
    this.miniMapCtx = this.miniMapCanvas.getContext('2d')!;
    this.hudToggleBtn = this.root.querySelector('.ac-hud-toggle')!;
    this.mobileMenuBtn = this.root.querySelector('.ac-mobile-menu-btn')!;
    this.controlsStackEl = this.root.querySelector('.ac-controls-stack')!;
    this.joystickBaseEl = this.root.querySelector('.ac-joystick-base')!;
    this.joystickKnobEl = this.root.querySelector('.ac-joystick-knob')!;
    this.touchInteractBtn = this.root.querySelector('.ac-touch-btn-interact')!;
    this.touchInteractEmojiEl = this.root.querySelector('.ac-touch-interact-emoji')!;
    this.touchInteractBadgeEl = this.root.querySelector('.ac-touch-interact-badge')!;
    this.touchRunBtn = this.root.querySelector('.ac-touch-btn-run')!;
    this.touchEmoteBtn = this.root.querySelector('.ac-touch-btn-emote')!;

    this.root.querySelectorAll<HTMLButtonElement>('[data-time]').forEach((btn) => {
      const time = btn.dataset.time as TimeOfDay;
      this.timeButtons.set(time, btn);
      btn.addEventListener('click', () => callbacks.onSelectTime(time));
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-weather]').forEach((btn) => {
      const weather = btn.dataset.weather as WeatherType;
      this.weatherButtons.set(weather, btn);
      btn.addEventListener('click', () => callbacks.onSelectWeather(weather));
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-sticker]').forEach((btn) => {
      const file = btn.dataset.sticker!;
      const label = btn.dataset.label!;
      btn.addEventListener('click', () => callbacks.onSelectSticker(file, label));
    });

    this.promptEl.addEventListener('click', () => callbacks.onTriggerInteract());
    this.hudToggleBtn.addEventListener('click', () => this.toggleHudHidden());

    this.mobileMenuBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.setMobileMenuOpen(!this.mobileMenuOpen);
    });

    // Close mobile controls drawer when tapping outside it
    document.addEventListener('pointerdown', (event) => {
      if (!this.mobileMenuOpen) return;
      const target = event.target as Node | null;
      if (
        target &&
        !this.controlsStackEl.contains(target) &&
        !this.mobileMenuBtn.contains(target)
      ) {
        this.setMobileMenuOpen(false);
      }
    });

    this.bindTouchControls();
  }

  private bindTouchControls(): void {
    const updateFromPointer = (clientX: number, clientY: number) => {
      const rect = this.joystickBaseEl.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist > this.joystickMaxRadius) {
        dx = (dx / dist) * this.joystickMaxRadius;
        dy = (dy / dist) * this.joystickMaxRadius;
      }

      this.joystickKnobEl.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;

      const normX = dx / this.joystickMaxRadius;
      const normZ = dy / this.joystickMaxRadius;
      const mag = Math.hypot(normX, normZ);
      if (mag < 0.08) {
        this.callbacks.onVirtualMove(0, 0);
      } else {
        this.callbacks.onVirtualMove(normX, normZ);
      }
    };

    const resetJoystick = () => {
      this.joystickPointerId = null;
      this.joystickBaseEl.classList.remove('active');
      this.joystickKnobEl.style.transform = 'translate3d(0px, 0px, 0)';
      this.callbacks.onVirtualMove(0, 0);
    };

    this.joystickBaseEl.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.joystickPointerId = event.pointerId;
      this.joystickBaseEl.setPointerCapture(event.pointerId);
      this.joystickBaseEl.classList.add('active');
      updateFromPointer(event.clientX, event.clientY);
    });

    this.joystickBaseEl.addEventListener('pointermove', (event) => {
      if (event.pointerId !== this.joystickPointerId) return;
      event.preventDefault();
      updateFromPointer(event.clientX, event.clientY);
    });

    const handleRelease = (event: PointerEvent) => {
      if (event.pointerId !== this.joystickPointerId) return;
      event.preventDefault();
      resetJoystick();
    };

    this.joystickBaseEl.addEventListener('pointerup', handleRelease);
    this.joystickBaseEl.addEventListener('pointercancel', handleRelease);
    window.addEventListener('blur', resetJoystick);

    this.touchInteractBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.callbacks.onTriggerInteract();
    });

    this.touchRunBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.virtualRunActive = !this.virtualRunActive;
      this.touchRunBtn.classList.toggle('active', this.virtualRunActive);
      this.touchRunBtn.setAttribute('aria-pressed', String(this.virtualRunActive));
      this.callbacks.onVirtualRunChange(this.virtualRunActive);
    });

    this.touchEmoteBtn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.callbacks.onTriggerEmote();
    });
  }

  private setMobileMenuOpen(open: boolean): void {
    this.mobileMenuOpen = open;
    this.root.classList.toggle('mobile-menu-open', open);
    this.mobileMenuBtn.classList.toggle('active', open);
    this.mobileMenuBtn.setAttribute('aria-expanded', String(open));
  }

  public isHudHidden(): boolean {
    return this.hudHidden;
  }

  public setHudHidden(hidden: boolean): void {
    this.hudHidden = hidden;
    this.root.classList.toggle('hud-hidden', hidden);
    this.hudToggleBtn.setAttribute('aria-pressed', String(hidden));
    this.hudToggleBtn.setAttribute('aria-label', hidden ? '顯示介面' : '隱藏介面');
    this.hudToggleBtn.title = hidden ? '顯示介面 (H)' : '隱藏介面 (H)';

    const iconEl = this.hudToggleBtn.querySelector('.ac-hud-toggle-icon')!;
    const labelEl = this.hudToggleBtn.querySelector('.ac-hud-toggle-label')!;
    iconEl.innerHTML = hidden ? EYE_OPEN_SVG : EYE_OFF_SVG;
    labelEl.textContent = hidden ? '顯示介面' : '隱藏介面';

    if (hidden) {
      this.setMobileMenuOpen(false);
      this.joystickPointerId = null;
      this.joystickBaseEl.classList.remove('active');
      this.joystickKnobEl.style.transform = 'translate3d(0px, 0px, 0)';
      this.callbacks.onVirtualMove(0, 0);
    }
  }

  public toggleHudHidden(): void {
    this.setHudHidden(!this.hudHidden);
  }

  public setActiveTime(time: TimeOfDay): void {
    this.timeButtons.forEach((btn, key) => {
      btn.classList.toggle('active', key === time);
    });
  }

  public setActiveWeather(weather: WeatherType): void {
    this.weatherButtons.forEach((btn, key) => {
      btn.classList.toggle('active', key === weather);
    });
  }

  public updateInventory(inv: FruitInventory): void {
    this.appleCountEl.textContent = String(inv.apple);
    this.orangeCountEl.textContent = String(inv.orange);
    this.peachCountEl.textContent = String(inv.peach);
  }

  public setInteractionPrompt(prompt: InteractionPrompt | null): void {
    if (!prompt) {
      this.promptEl.classList.add('hidden');
      this.touchInteractBtn.classList.remove('has-target');
      this.touchInteractEmojiEl.textContent = '✋';
      this.touchInteractBadgeEl.classList.add('hidden');
      return;
    }
    this.promptEl.classList.remove('hidden');
    this.promptEl.innerHTML = `
      <span class="ac-prompt-emoji">${prompt.emoji}</span>
      <span class="ac-prompt-text">${prompt.label}</span>
      <kbd>${prompt.keyHint}</kbd>
    `;

    this.touchInteractBtn.classList.add('has-target');
    this.touchInteractEmojiEl.textContent = prompt.emoji;
    this.touchInteractBadgeEl.textContent = `${prompt.emoji} ${prompt.label}`;
    this.touchInteractBadgeEl.classList.remove('hidden');
  }

  public showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    if (this.toastTimeout !== null) {
      window.clearTimeout(this.toastTimeout);
    }
    this.toastTimeout = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
      this.toastTimeout = null;
    }, 2100);
  }

  public updateMiniMap(
    playerX: number,
    playerZ: number,
    facingAngle: number,
    terrain: IslandTerrain,
    landmarks: MapLandmark[]
  ): void {
    const district = getDistrictLabel(playerX, playerZ);
    if (district !== this.lastDistrict) {
      this.lastDistrict = district;
      this.districtEl.textContent = district;
    }

    const ctx = this.miniMapCtx;
    const w = this.miniMapCanvas.width;
    const h = this.miniMapCanvas.height;

    const toMapX = (wx: number) => w * 0.5 + (wx / 54) * (w * 0.46);
    const toMapY = (wz: number) => h * 0.47 + (wz / 48) * (h * 0.46);

    // Ocean backdrop
    ctx.fillStyle = '#7ad4e6';
    ctx.fillRect(0, 0, w, h);

    // Sandy beach rounded rectangle
    const drawRoundRect = (cx: number, cy: number, rw: number, rh: number, r: number) => {
      ctx.beginPath();
      ctx.roundRect(cx - rw, cy - rh, rw * 2, rh * 2, r);
      ctx.fill();
    };

    const beachW = (terrain.beachHalfW / 54) * (w * 0.46);
    const beachH = (terrain.beachHalfD / 48) * (h * 0.46);
    ctx.fillStyle = '#fae7c6';
    drawRoundRect(w * 0.5, h * 0.47, beachW, beachH, 16);

    // Lush meadow grass island
    const grassW = (terrain.grassHalfW / 54) * (w * 0.46);
    const grassH = (terrain.grassHalfD / 48) * (h * 0.46);
    ctx.fillStyle = '#97d875';
    drawRoundRect(w * 0.5, h * 0.47, grassW, grassH, 12);

    // Southern Pier
    ctx.fillStyle = '#d9a06c';
    ctx.fillRect(toMapX(-1.8), toMapY(35.5), toMapX(1.8) - toMapX(-1.8), toMapY(44.5) - toMapY(35.5));

    // Winding river ribbon
    ctx.strokeStyle = '#68cae0';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let wx = -48; wx <= 48; wx += 4) {
      const mx = toMapX(wx);
      const my = toMapY(terrain.getRiverCenterZ(wx));
      if (wx === -48) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.stroke();

    // Two wooden bridges
    ctx.fillStyle = '#c48652';
    for (const b of terrain.bridges) {
      ctx.fillRect(toMapX(b.x) - 3.5, toMapY(b.z) - 5, 7, 10);
    }

    // Central plaza circle
    ctx.fillStyle = '#fef4e4';
    ctx.beginPath();
    ctx.arc(toMapX(0), toMapY(0), 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f68db1';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Town landmarks
    for (const lm of landmarks) {
      const lx = toMapX(lm.x);
      const ly = toMapY(lm.z);
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#472a1c';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Zhubao live marker + facing pointer
    const px = toMapX(playerX);
    const py = toMapY(playerZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-facingAngle + Math.PI);
    ctx.fillStyle = '#ff6b9a';
    ctx.strokeStyle = '#472a1c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.6, 4.6);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.6, 4.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
