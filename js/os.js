const STORAGE_KEYS = {
  WALLPAPER: "shadow_os_wallpaper",
  THEME: "shadow_os_theme"
};

const winEl = document.getElementById("app-window");
const headerEl = document.getElementById("window-header");
const titleEl = document.getElementById("window-title");
const bodyEl = document.getElementById("window-body");
const activeAppEl = document.getElementById("active-app-name");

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

/* --- アプリ開閉 --- */
function openApp(appId) {
  winEl.classList.remove("hidden");

  if (appId === "settings") {
    titleEl.textContent = "⚙️ Settings";
    activeAppEl.textContent = "Settings";
    bodyEl.innerHTML = renderSettingsApp();
    bindWallpaperInput();
    return;
  }

  if (appId === "sns") {
    titleEl.textContent = "🌐 Chatter";
    activeAppEl.textContent = "Chatter";
    bodyEl.innerHTML = renderChatterApp();
    return;
  }

  const placeholders = {
    terminal: { title: "💻 Terminal", icon: "💻", name: "Terminal" },
    darkweb: { title: "🧅 OnionMarket", icon: "🧅", name: "OnionMarket" },
    files: { title: "📁 Files", icon: "📁", name: "Files" }
  };

  const app = placeholders[appId];
  titleEl.textContent = app.title;
  activeAppEl.textContent = app.name;
  bodyEl.innerHTML = `
    <div class="placeholder-box">
      <div class="big-icon">${app.icon}</div>
      <p><strong>${app.name}</strong> は次のステップで実装します。</p>
    </div>
  `;
}

function closeApp() {
  winEl.classList.add("hidden");
  winEl.classList.remove("maximized");
  activeAppEl.textContent = "Desktop";
}

function toggleMaximize() {
  winEl.classList.toggle("maximized");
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

/* --- ウィンドウのドラッグ移動（マウス・iPadタッチ両対応） --- */
let isDragging = false;
let offsetX = 0;
let offsetY = 0;

headerEl.addEventListener("pointerdown", (e) => {
  if (e.target.closest(".window-controls") || winEl.classList.contains("maximized")) return;
  isDragging = true;
  const rect = winEl.getBoundingClientRect();
  winEl.style.transform = "none";
  winEl.style.left = `${rect.left}px`;
  winEl.style.top = `${rect.top}px`;
  offsetX = e.clientX - rect.left;
  offsetY = e.clientY - rect.top;
  headerEl.setPointerCapture(e.pointerId);
});

headerEl.addEventListener("pointermove", (e) => {
  if (!isDragging) return;
  const nextX = Math.max(0, Math.min(window.innerWidth - 100, e.clientX - offsetX));
  const nextY = Math.max(34, Math.min(window.innerHeight - 100, e.clientY - offsetY));
  winEl.style.left = `${nextX}px`;
  winEl.style.top = `${nextY}px`;
});

headerEl.addEventListener("pointerup", () => {
  isDragging = false;
});

/* --- 初期化 --- */
loadSavedSettings();
