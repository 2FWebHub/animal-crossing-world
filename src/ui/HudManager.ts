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
}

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
  private readonly timeButtons = new Map<TimeOfDay, HTMLButtonElement>();
  private readonly weatherButtons = new Map<WeatherType, HTMLButtonElement>();

  private toastTimeout: number | null = null;
  private lastDistrict = '';

  constructor(callbacks: HudCallbacks) {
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
        <div class="ac-left-stack">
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

        <div class="ac-controls-stack">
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

      <div class="ac-toast" aria-live="polite"></div>

      <div class="ac-bottom-bar">
        <div class="ac-bottom-left">
          <div class="ac-card ac-minimap-card" title="豬寶小鎮地圖">
            <canvas class="ac-minimap" width="168" height="140"></canvas>
          </div>

          <div class="ac-card ac-help">
            <span><kbd>WASD</kbd>/<kbd>↑↓←→</kbd> 移動</span>
            <span><kbd>Shift</kbd> 跑步</span>
            <span><kbd>Space</kbd>/<kbd>E</kbd> 搖樹撿果</span>
            <span><kbd>F</kbd> 貼圖</span>
          </div>
        </div>

        <button type="button" class="ac-prompt hidden"></button>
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
      return;
    }
    this.promptEl.classList.remove('hidden');
    this.promptEl.innerHTML = `
      <span class="ac-prompt-emoji">${prompt.emoji}</span>
      <span class="ac-prompt-text">${prompt.label}</span>
      <kbd>${prompt.keyHint}</kbd>
    `;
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
