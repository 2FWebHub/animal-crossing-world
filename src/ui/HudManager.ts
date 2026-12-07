import { FruitInventory, InteractionPrompt, TimeOfDay, WeatherType } from '../types';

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

export class HudManager {
  private readonly root: HTMLDivElement;
  private readonly appleCountEl: HTMLSpanElement;
  private readonly orangeCountEl: HTMLSpanElement;
  private readonly peachCountEl: HTMLSpanElement;
  private readonly promptEl: HTMLButtonElement;
  private readonly toastEl: HTMLDivElement;
  private readonly timeButtons = new Map<TimeOfDay, HTMLButtonElement>();
  private readonly weatherButtons = new Map<WeatherType, HTMLButtonElement>();

  private toastTimeout: number | null = null;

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
        <div class="ac-card ac-brand">
          <div class="ac-title-row">
            <div class="ac-avatar-frame">
              <img src="./stickers/main.png" alt="豬寶頭像" class="ac-avatar" />
            </div>
            <div>
              <h1>豬寶的小島物語</h1>
              <p class="ac-subtitle">繪本插畫風 · Three.js</p>
            </div>
          </div>
          <div class="ac-basket" title="已採收的水果">
            <span class="ac-fruit-pill">🍎 <strong data-fruit="apple">0</strong></span>
            <span class="ac-fruit-pill">🍊 <strong data-fruit="orange">0</strong></span>
            <span class="ac-fruit-pill">🍑 <strong data-fruit="peach">0</strong></span>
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
        <div class="ac-card ac-help">
          <span><kbd>WASD</kbd> / <kbd>↑↓←→</kbd> 移動</span>
          <span><kbd>Shift</kbd> 跑步</span>
          <span><kbd>Space</kbd> / <kbd>E</kbd> 搖樹與撿果</span>
          <span><kbd>F</kbd> 貼圖</span>
          <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> 時段</span>
          <span><kbd>C</kbd><kbd>R</kbd><kbd>V</kbd> 天氣</span>
        </div>

        <button type="button" class="ac-prompt hidden"></button>
      </div>
    `;

    document.body.appendChild(this.root);

    this.appleCountEl = this.root.querySelector('[data-fruit="apple"]')!;
    this.orangeCountEl = this.root.querySelector('[data-fruit="orange"]')!;
    this.peachCountEl = this.root.querySelector('[data-fruit="peach"]')!;
    this.promptEl = this.root.querySelector('.ac-prompt')!;
    this.toastEl = this.root.querySelector('.ac-toast')!;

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
}
