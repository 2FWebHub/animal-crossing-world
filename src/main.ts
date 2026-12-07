import * as THREE from 'three';
import './style.css';
import { EnvironmentSystem } from './core/EnvironmentSystem';
import { SceneManager } from './core/SceneManager';
import { updateWorldCurveOrigin } from './core/WorldCurve';
import { Player } from './entities/Player';
import { InputManager } from './input/InputManager';
import { FruitInventory, TimeOfDay, WeatherType } from './types';
import { HudManager, ZHUBAO_STICKERS } from './ui/HudManager';
import { WeatherSystem } from './weather/WeatherSystem';
import { IslandWorld } from './world/IslandWorld';
import { FRUIT_META } from './world/PropsFactory';

const appContainer = document.getElementById('app')!;

const sceneManager = new SceneManager(appContainer);
const environment = new EnvironmentSystem(sceneManager.scene);
const world = new IslandWorld();
sceneManager.scene.add(world.group);

const player = new Player(sceneManager.scene);
const weatherSystem = new WeatherSystem(sceneManager.scene);

const inventory: FruitInventory = {
  apple: 0,
  orange: 0,
  peach: 0,
};

let emoteIndex = 0;

const TIME_LABELS: Record<TimeOfDay, string> = {
  day: '☀️ 已切換至白天',
  sunset: '🌅 已切換至黃昏',
  night: '🌙 已切換至夜晚（全鎮路燈、建築與海濱燈塔已點燈）',
};

const WEATHER_LABELS: Record<WeatherType, string> = {
  clear: '🌤️ 天氣放晴了',
  rain: '🌧️ 開始下雨了（豬寶自動撐起小傘）',
  snow: '❄️ 下起雪來了，小鎮漸漸染上冬日雪景',
};

const setTime = (time: TimeOfDay) => {
  environment.setTimeOfDay(time);
  hud.setActiveTime(time);
  hud.showToast(TIME_LABELS[time]);

  if (time === 'day') {
    player.showSticker('01.png', 2.4);
  } else if (time === 'night') {
    player.showSticker('02.png', 2.6);
  } else {
    player.showSticker('03.png', 2.2);
  }
};

const setWeather = (weather: WeatherType) => {
  environment.setWeather(weather);
  weatherSystem.setWeather(weather);
  hud.setActiveWeather(weather);
  hud.showToast(WEATHER_LABELS[weather]);

  if (weather === 'rain') {
    player.showSticker('08.png', 2.5);
  } else if (weather === 'snow') {
    player.showSticker('03.png', 2.4);
  } else {
    player.showSticker('01.png', 2.2);
  }
};

const triggerSticker = (file: string, label: string) => {
  player.showSticker(file, 2.6);
  player.triggerHop();
  hud.showToast(`🐷 豬寶：「${label}！」`);
};

const handleInteract = () => {
  const result = world.triggerInteraction(player.position);
  if (result.action === 'picked' && result.fruitKind) {
    inventory[result.fruitKind] += 1;
    hud.updateInventory(inventory);
    player.triggerHop();
    player.showSticker('03.png', 2.2);
    const meta = FRUIT_META[result.fruitKind];
    hud.showToast(`${meta.emoji} 豬寶獲得了 1 顆${meta.nameZh}！`);
  } else if (result.action === 'shook') {
    player.triggerHop();
    player.showSticker('05.png', 2.0);
  }
};

const triggerNextEmote = () => {
  const preset = ZHUBAO_STICKERS[emoteIndex % ZHUBAO_STICKERS.length];
  emoteIndex += 1;
  triggerSticker(preset.file, preset.label);
};

const input = new InputManager({
  onInteract: handleInteract,
  onEmoteShortcut: triggerNextEmote,
  onTimeShortcut: setTime,
  onWeatherShortcut: setWeather,
  onToggleHud: () => hud.toggleHudHidden(),
});

const hud = new HudManager({
  onSelectTime: setTime,
  onSelectWeather: setWeather,
  onSelectSticker: triggerSticker,
  onTriggerInteract: handleInteract,
  onTriggerEmote: triggerNextEmote,
  onVirtualMove: (x, z) => input.setVirtualAxes(x, z),
  onVirtualRunChange: (running) => input.setVirtualRunning(running),
});

// Warm greeting sticker when entering the town!
window.setTimeout(() => {
  player.showSticker('01.png', 2.8);
}, 500);

const clock = new THREE.Clock();

function animate(): void {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  const { x: moveX, z: moveZ } = input.getMoveAxes();
  const running = input.isRunning();

  player.update(
    dt,
    elapsed,
    moveX,
    moveZ,
    running,
    weatherSystem.getWeather(),
    world.terrain,
    world.colliders
  );

  // Center spherical planet curvature cleanly on Zhubao!
  updateWorldCurveOrigin(player.position.x, player.position.z);

  environment.update(dt, elapsed, player.position);
  weatherSystem.update(dt, elapsed, player.position, world.terrain);
  world.update(dt, elapsed, environment.getNightGlow(), weatherSystem.getSnowFactor());
  sceneManager.updateCamera(player.position, dt);

  hud.updateMiniMap(
    player.position.x,
    player.position.z,
    player.getFacingAngle(),
    world.terrain,
    world.landmarks
  );

  const nearest = world.getNearestInteraction(player.position);
  hud.setInteractionPrompt(nearest ? nearest.prompt : null);

  sceneManager.render();
}

animate();
