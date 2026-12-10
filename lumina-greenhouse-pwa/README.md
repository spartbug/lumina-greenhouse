# 掌上花園 · 微光溫室（PWA 療癒系應用程式）

這是一個**完全免編譯、支援離線使用、可直接安裝到 iPhone / Android 手機主畫面**的 PWA（漸進式網頁應用程式）專案。

## 專案結構

```text
lumina-greenhouse-pwa/
├── index.html             # 主頁面（含完整 iOS / Android PWA meta 標籤與 Safe Area 適配）
├── styles.css             # 100% 離線自包含樣式（不依賴任何外部 CDN）
├── app.js                 # 溫室互動、物理天氣罐、4-7-8 花瓣呼吸、放流湖畔與 PWA 安裝提示
├── manifest.webmanifest   # Web App Manifest（名稱、全螢幕獨立視窗、桌面圖示）
├── sw.js                  # 離線優先 Service Worker（預快取所有圖片與程式碼）
├── icons/                 # 專屬繪本溫室 App 圖示（192px、512px、maskable、iOS 180px）
└── assets/                # 44 張高畫質手繪 WebP 素材（日夜拱窗、玻璃罩、小貓、植物、光珠與裝飾）
```

---

## 如何免費部署上線（1 分鐘）

> PWA 的「加入主畫面」與離線快取功能需要透過 **HTTPS 網址**運作，以下任選一種最簡單的方式免費部署即可：

### 方法一：Netlify Drop（最簡單，不用懂 Git）
1. 打開 [https://app.netlify.com/drop](https://app.netlify.com/drop)
2. 直接把整個 `lumina-greenhouse-pwa` 資料夾拖進網頁中
3. 幾秒鐘後就會拿到一個專屬的 `https://xxx.netlify.app` 網址！

### 方法二：GitHub Pages / Cloudflare Pages / Vercel
* 把本資料夾推送到任一個 GitHub Repository，開啟 **Settings → Pages → Deploy from branch (`main` / root)**，或直接匯入 Cloudflare Pages / Vercel 即可免費部署（零建置指令，Publish directory 設為 `.`）。

### 本機預覽測試
在資料夾內執行任一靜態伺服器即可於 `http://localhost:8080` 測試：
```bash
python3 -m http.server 8080
```

---

## 如何加到手機主畫面當成 App 使用

* **iPhone（iOS Safari）**：
  1. 用 **Safari** 開啟部署好的網址
  2. 點擊底部工具列的 **「分享」圖示**（方框加向上箭頭）
  3. 往下滑選擇 **「加入主畫面」** → 點擊右上角 **「新增」**
  4. 回到桌面點開「微光溫室」圖示，即會以全螢幕 App 模式開啟並支援離線使用！
* **Android（Chrome）**：
  1. 用 **Chrome** 開啟部署好的網址
  2. 點擊右上角「安裝 App」按鈕（或瀏覽器選單 → **「安裝應用程式」／「加到主畫面」**）即可！
