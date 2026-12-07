# 豬寶的小島物語 — 繪本插畫風 Three.js 世界

使用 **Vite + TypeScript + Three.js** 打造的動物森友會風格繪本插畫小島，主角為 3D 暖咖啡描邊版「豬寶」，並整合真實 LINE 貼圖頭頂氣泡。純前端靜態專案，可直接免費部署至 **Cloudflare Pages** 或 **GitHub Pages**。

## 功能特色
- **繪本插畫畫風**：暖深咖啡色粗描邊（`#472a1c`）、粉彩賽璐璐著色（`MeshToonMaterial`）、手繪水彩草地／沙灘／蜜桃魚鱗瓦屋頂紋理與微紙張肌理
- **3D 豬寶主角**：蜜桃毛絨豬頭套、圓耳朵、粉紅小翅膀、大方框粉紅眼鏡、豬鼻子、長圍巾與碎花睡褲；下雨時會自動撐起蜜桃粉小傘
- **LINE 貼圖氣泡**：左上角豬寶頭像、右上角 6 顆貼圖表情鈕（或按 `F` 鍵），切換時段／天氣與採收水果時也會自動跳出對應貼圖
- **互動小島**：靠近果樹按 `Space` / `E` 搖樹掉果（蘋果／橘子／水蜜桃），撿起計入水果籃
- **時段與天氣**：`白天 (1)` / `黃昏 (2)` / `夜晚 (3)`（小屋與路燈夜間點燈），`晴天 (C)` / `下雨 (R)` / `下雪 (V)`（下雪會讓全島漸漸覆雪）

## 本地開發與建置
```bash
npm install
npm run dev
npm run build
```

## 免費部署
### Cloudflare Pages
1. 連結此 GitHub Repository
2. Build command：`npm run build`
3. Build output directory：`dist`

### GitHub Pages
已內建 `.github/workflows/deploy-pages.yml`，只需到 Repository **Settings → Pages → Source** 選擇 **GitHub Actions** 即可自動部署上線。
