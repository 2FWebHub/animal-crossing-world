export type TimeOfDay = 'day' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'rain' | 'snow';

export type FruitKind = 'apple' | 'orange' | 'peach';

export interface CircleCollider {
  type: 'circle';
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  type: 'box';
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}

export type WorldCollider = CircleCollider | BoxCollider;

export interface FruitInventory {
  apple: number;
  orange: number;
  peach: number;
}

export interface InteractionPrompt {
  label: string;
  keyHint: string;
  emoji: string;
}

export interface MapLandmark {
  x: number;
  z: number;
  label: string;
  emoji: string;
  color: string;
}
