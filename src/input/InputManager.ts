import { TimeOfDay, WeatherType } from '../types';

export interface InputCallbacks {
  onInteract?: () => void;
  onEmoteShortcut?: () => void;
  onTimeShortcut?: (time: TimeOfDay) => void;
  onWeatherShortcut?: (weather: WeatherType) => void;
}

export class InputManager {
  private readonly keys = new Set<string>();
  private callbacks: InputCallbacks;

  constructor(callbacks: InputCallbacks = {}) {
    this.callbacks = callbacks;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }

    const wasDown = this.keys.has(code);
    this.keys.add(code);

    if (!wasDown) {
      if (code === 'Space' || code === 'KeyE') {
        this.callbacks.onInteract?.();
      } else if (code === 'KeyF') {
        this.callbacks.onEmoteShortcut?.();
      } else if (code === 'Digit1') {
        this.callbacks.onTimeShortcut?.('day');
      } else if (code === 'Digit2') {
        this.callbacks.onTimeShortcut?.('sunset');
      } else if (code === 'Digit3') {
        this.callbacks.onTimeShortcut?.('night');
      } else if (code === 'KeyC') {
        this.callbacks.onWeatherShortcut?.('clear');
      } else if (code === 'KeyR') {
        this.callbacks.onWeatherShortcut?.('rain');
      } else if (code === 'KeyV') {
        this.callbacks.onWeatherShortcut?.('snow');
      }
    }
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
  };

  public getMoveAxes(): { x: number; z: number } {
    let x = 0;
    let z = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;

    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  public isRunning(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
