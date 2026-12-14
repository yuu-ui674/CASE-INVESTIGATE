const STORAGE_KEYS = {
  WALLPAPER: "shadow_os_wallpaper",
  THEME: "shadow_os_theme",
  WALLET_XMR: "shadow_os_xmr"
};

const APP_META = {
  sns: { title: "🌐 Chatter", name: "Chatter", icon: "🌐" },
  terminal: { title: "💻 Terminal", name: "Terminal", icon: "💻" },
  darkweb: { title: "🧅 OnionMarket", name: "OnionMarket", icon: "🧅" },
  files: { title: "📁 Files", name: "Files", icon: "📁" },
  settings: { title: "⚙️ Settings", name: "Settings", icon: "⚙️" }
};

const desktopEl = document.getElementById("desktop");
const activeAppEl = document.getElementById("active-app-name");

const openWindows = {};
let topZIndex = 20;

/* --- XMRウォレット管理（localStorage保存） --- */
function getWalletXmr() {
  const saved = localStorage.getItem(STORAGE_KEYS.WALLET_XMR);
  if (saved === null) return 100;
  const parsed = Number(saved);
  return Number.isNaN(parsed) ? 100 : parsed;
}

function addWalletXmr(amount) {
  const next = Math.max(0, getWalletXmr() + amount);
  localStorage.setItem(STORAGE_KEYS.WALLET_XMR, String(next));

  if (openWindows.darkweb) {
    const body = openWindows.darkweb.querySelector(".window-body");
    if (body) body.innerHTML = getAppContentHtml("darkweb");
  }
  return next;
}

/* --- 時計の更新 --- */
function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  document.getElementById("clock").textContent = `${hh}:${mm}`;
}
updateClock();
setInterval(updateClock, 1000 * 15);

/* --- 保存された壁紙とテーマの復元 --- */
function loadSavedSettings() {
  const savedWallpaper = localStorage.getItem(STORAGE_KEYS.WALLPAPER);
  if (savedWallpaper) {
    document.body.style.backgroundImage = `url("${savedWallpaper}")`;
  }

  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || "dark";
  applyTheme(savedTheme, false);
}

function applyTheme(theme, save = true) {
  document.body.classList.remove("theme-dark", "theme-light");
  document.body.classList.add(`theme-${theme}`);
  if (save) {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }
}

/* --- アプリの中身HTMLを返す --- */
function getAppContentHtml(appId) {
  if (appId === "settings") {
    return renderSettingsApp();
  }
  if (appId === "sns") {
    return renderChatterApp();
  }
  if (appId === "terminal") {
    return renderTerminalApp();
  }
  if (appId === "files") {
    return renderFilesApp();
  }
  if (appId === "darkweb") {
    return `
      <div class="setting-section" style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <h3 style="margin-bottom:2px;">🕶️ Anonymous Wallet</h3>
          <p class="setting-desc" style="margin-bottom:0;">暗号通貨 Monero 残高</p>
        </div>
        <div style="font-size:20px; font-weight:700; color:#34d399;">${getWalletXmr()} XMR</div>
      </div>
      <div class="placeholder-box">
        <div class="big-icon">🧅</div>
        <p><strong>OnionMarket</strong> のショップ機能は次のステップで実装します。</p>
      </div>
    `;
  }
  const meta = APP_META[appId];
  return `
    <div class="placeholder-box">
      <div class="big-icon">${meta.icon}</div>
      <p><strong>${meta.name}</strong> は次のステップで実装します。</p>
    </div>
  `;
}

/* --- ウィンドウを最前面にフォーカス --- */
function focusWindow(appId) {
  const win = openWindows[appId];
  if (!win) return;

  Object.values(openWindows).forEach((w) => w.classList.remove("focused"));
  topZIndex += 1;
  win.style.zIndex = topZIndex;
  win.classList.add("focused");
  activeAppEl.textContent = APP_META[appId].name;
}

/* --- ドックの起動中ドット更新 --- */
function updateDockIndicators() {
  document.querySelectorAll(".dock-item").forEach((btn) => {
    const id = btn.dataset.app;
    if (openWindows[id]) {
      btn.classList.add("open");
    } else {
      btn.classList.remove("open");
    }
  });
}

/* --- アプリを開く（複数同時起動対応） --- */
function openApp(appId) {
  const meta = APP_META[appId];
  if (!meta) return;

  // すでに開いている場合
  if (openWindows[appId]) {
    if (appId !== "terminal") {
      const body = openWindows[appId].querySelector(".window-body");
      body.innerHTML = getAppContentHtml(appId);
      if (appId === "settings") bindWallpaperInput();
    }
    focusWindow(appId);
    return;
  }

  const openCount = Object.keys(openWindows).length;
  const win = document.createElement("section");
  win.className = `window app-${appId}`;
  win.dataset.app = appId;

  const baseLeft = Math.max(16, Math.min(window.innerWidth - 520, 60 + openCount * 42));
  const baseTop = Math.max(46, Math.min(window.innerHeight - 480, 54 + openCount * 32));
  win.style.left = `${baseLeft}px`;
  win.style.top = `${baseTop}px`;

  win.innerHTML = `
    <div class="window-header">
      <div class="window-controls">
        <button class="win-btn close" onclick="closeApp('${appId}')" aria-label="閉じる"></button>
        <button class="win-btn minimize" onclick="closeApp('${appId}')" aria-label="最小化"></button>
        <button class="win-btn maximize" onclick="toggleMaximize('${appId}')" aria-label="最大化"></button>
      </div>
      <div class="window-title">${meta.title}</div>
      <div class="window-spacer"></div>
    </div>
    <div class="window-body">${getAppContentHtml(appId)}</div>
  `;

  desktopEl.appendChild(win);
  openWindows[appId] = win;

  if (appId === "settings") {
    bindWallpaperInput();
  }
  if (appId === "terminal") {
    initTerminalEvents();
  }

  win.addEventListener("pointerdown", () => focusWindow(appId));
  setupWindowDrag(win);

  updateDockIndicators();
  focusWindow(appId);
}

/* --- アプリを閉じる --- */
function closeApp(appId) {
  const win = openWindows[appId];
  if (!win) return;

  win.remove();
  delete openWindows[appId];
  updateDockIndicators();

  const remaining = Object.keys(openWindows);
  if (remaining.length > 0) {
    focusWindow(remaining[remaining.length - 1]);
  } else {
    activeAppEl.textContent = "Desktop";
  }
}

/* --- 完全フルスクリーン切替 --- */
function toggleMaximize(appId) {
  const win = openWindows[appId];
  if (!win) return;

  win.classList.toggle("maximized");
  focusWindow(appId);
}

/* --- ウィンドウごとのドラッグ移動 --- */
function setupWindowDrag(win) {
  const header = win.querySelector(".window-header");
  let isDragging = false;
  let offsetX = 0;
  let offsetY = 0;

  header.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".window-controls") || win.classList.contains("maximized")) return;
    isDragging = true;
    const rect = win.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    header.setPointerCapture(e.pointerId);
  });

  header.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const nextX = Math.max(0, Math.min(window.innerWidth - 100, e.clientX - offsetX));
    const nextY = Math.max(34, Math.min(window.innerHeight - 80, e.clientY - offsetY));
    win.style.left = `${nextX}px`;
    win.style.top = `${nextY}px`;
  });

  header.addEventListener("pointerup", () => {
    isDragging = false;
  });
}

/* --- 設定アプリの中身 --- */
function renderSettingsApp() {
  return `
    <div class="setting-section">
      <h3>🖼️ デスクトップ壁紙</h3>
      <p class="setting-desc">
        端末の写真ライブラリやファイルから好きな画像を壁紙に設定できます。<br>
        ※画像はブラウザ内だけに保存され、外部には送信されません。
      </p>
      <input type="file" id="wallpaper-input" accept="image/*" style="display:none;">
      <div class="btn-row">
        <button class="btn btn-primary" onclick="document.getElementById('wallpaper-input').click()">
          写真を選ぶ
        </button>
        <button class="btn btn-danger" onclick="resetWallpaper()">
          デフォルトに戻す
        </button>
      </div>
      <p id="wallpaper-status" class="setting-desc" style="margin-top:10px; margin-bottom:0;"></p>
    </div>

    <div class="setting-section">
      <h3>🎨 外観モード</h3>
      <p class="setting-desc">OSウィンドウの見た目を切り替えます。</p>
      <div class="btn-row">
        <button class="btn btn-secondary" onclick="applyTheme('dark')">🌙 ダーク</button>
        <button class="btn btn-secondary" onclick="applyTheme('light')">☀️ ライト</button>
      </div>
    </div>
  `;
}

/* --- 写真選択＆リサイズ保存処理 --- */
function bindWallpaperInput() {
  const input = document.getElementById("wallpaper-input");
  const status = document.getElementById("wallpaper-status");
  if (!input) return;

  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    status.textContent = "画像を読み込み中...";

    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        document.body.style.backgroundImage = `url("${dataUrl}")`;

        try {
          localStorage.setItem(STORAGE_KEYS.WALLPAPER, dataUrl);
          status.textContent = "✅ 壁紙を変更して保存しました！";
        } catch (err) {
          status.textContent = "⚠️ 壁紙は反映されましたが、容量制限で保存できませんでした。";
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };
}

function resetWallpaper() {
  localStorage.removeItem(STORAGE_KEYS.WALLPAPER);
  document.body.style.backgroundImage = "";
  const status = document.getElementById("wallpaper-status");
  if (status) status.textContent = "デフォルトの壁紙に戻しました。";
}

/* --- 初期化 --- */
loadSavedSettings();
