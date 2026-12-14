const STORAGE_KEYS = {
  WALLPAPER: "shadow_os_wallpaper",
  THEME: "shadow_os_theme",
  WALLET_XMR: "shadow_os_xmr",
  OWNED_TOOLS: "shadow_os_owned_tools",
  ACTIVE_TOOLS: "shadow_os_active_tools",
  HARDWARE: "shadow_os_hardware",
  COMPLETED_QUESTS: "shadow_os_completed_quests",
  LEAKED_FILES: "shadow_os_leaked_files",
  PUBLIC_IMPACT: "shadow_os_public_impact",
  DOWNLOADS: "shadow_os_downloads"
};

const APP_META = {
  sns: { title: "🌐 Chatter", name: "Chatter", icon: "🌐" },
  terminal: { title: "💻 Terminal", name: "Terminal", icon: "💻" },
  darkweb: { title: "🧅 OnionMarket", name: "OnionMarket", icon: "🧅" },
  files: { title: "📁 Files", name: "Files", icon: "📁" },
  settings: { title: "⚙️ Settings", name: "Settings", icon: "⚙️" },
  taskmanager: { title: "📊 Activity Monitor", name: "Activity Monitor", icon: "📊" }
};

const desktopEl = document.getElementById("desktop");
const activeAppEl = document.getElementById("active-app-name");

const openWindows = {};
let topZIndex = 20;

/* --- 逆探知（トレース）状態管理 --- */
const traceState = {
  level: 0,
  isGameOver: false
};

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

/* --- 全セーブデータ初期化（最初からやり直す） --- */
function resetAllSaveData(askConfirm = true) {
  if (askConfirm) {
    const ok = confirm("XMR残高・購入ツール・ダウンロードファイル・依頼の進行状況をすべて初期化して最初からやり直しますか？");
    if (!ok) return;
  }

  Object.values(STORAGE_KEYS).forEach((key) => {
    localStorage.removeItem(key);
  });
  location.reload();
}

/* --- 逆探知（TRACE）UI初期化＆更新 --- */
function initTraceUI() {
  const menubarRight = document.querySelector(".menubar-right");
  if (!menubarRight || document.getElementById("trace-pill")) return;

  const pill = document.createElement("span");
  pill.id = "trace-pill";
  pill.className = "status-pill trace-pill";
  pill.textContent = "📡 TRACE 0%";
  menubarRight.insertBefore(pill, menubarRight.firstChild);
}

function updateTraceUI() {
  const pill = document.getElementById("trace-pill");
  if (!pill) return;

  const percent = Math.min(100, Math.max(0, Math.round(traceState.level)));
  pill.textContent = `📡 TRACE ${percent}%`;
  pill.classList.remove("warn", "danger");

  if (percent >= 80) {
    pill.classList.add("danger");
  } else if (percent >= 50) {
    pill.classList.add("warn");
  }
}

function addTrace(amount) {
  if (traceState.isGameOver) return;
  traceState.level = Math.min(100, traceState.level + amount);
  updateTraceUI();

  if (traceState.level >= 100) {
    triggerGameOver();
  }
}

function reduceTrace(amount) {
  if (traceState.isGameOver) return;
  traceState.level = Math.max(0, traceState.level - amount);
  updateTraceUI();
}

/* --- リアルタイム逆探知ループ（0.5秒ごとに更新） --- */
function startTraceLoop() {
  setInterval(() => {
    if (traceState.isGameOver) return;

    const isRemote = typeof terminalState !== "undefined" && terminalState.host !== "localhost";
    const proxyOn = typeof terminalState !== "undefined" && terminalState.proxyActive;

    if (isRemote) {
      const delta = proxyOn ? 0.45 : 0.75;
      addTrace(delta);
    } else if (traceState.level > 0) {
      reduceTrace(0.75);
    }
  }, 500);
}

/* --- Activity Monitor のリアルタイム更新ループ（1.5秒ごと） --- */
function startMonitorLoop() {
  setInterval(() => {
    if (traceState.isGameOver) return;
    if (openWindows.taskmanager && typeof refreshTaskManagerApp === "function") {
      refreshTaskManagerApp();
    }
  }, 1500);
}

/* --- ゲームオーバー（逆探知100%到達） --- */
function triggerGameOver() {
  if (traceState.isGameOver) return;
  traceState.isGameOver = true;

  const overlay = document.createElement("div");
  overlay.id = "gameover-overlay";
  overlay.innerHTML = `
    <div class="gameover-box">
      <div class="gameover-badge">CRITICAL ALERT // 100% TRACED</div>
      <h1 class="gameover-title">⚠️ CONNECTION TRACED</h1>
      <p class="gameover-desc">
        発信源の物理IPが特定されました。<br>
        サイバー犯罪対策室により SHADOW_OS は強制ロックされました。
      </p>
      <button class="btn btn-danger gameover-btn" onclick="resetAllSaveData(false)">
        🔄 最初からやり直す
      </button>
    </div>
  `;
  document.body.appendChild(overlay);
}

/* --- マルチエンディング判定＆リザルト表示（全3案件決着時） --- */
function triggerEnding() {
  if (traceState.isGameOver || document.getElementById("ending-overlay")) return;

  const impact = typeof getPublicImpact === "function" ? getPublicImpact() : 0;
  const xmr = getWalletXmr();
  const leakedCount = typeof DM_REQUESTS !== "undefined"
    ? DM_REQUESTS.filter((q) => q.status === "leaked").length
    : 0;

  let routeClass = "ending-neutral";
  let badge = "ENDING 03 // DOUBLE AGENT";
  let title = "🎭 灰色の二重スパイ";
  let desc =
    "闇のブローカーに情報を売りつつ、要所では世論へ真実をリークした。<br>" +
    "どの組織にも属さず、情報そのものを操る伝説の影として生き残った。";

  if (impact >= 70 || leakedCount >= 2) {
    routeClass = "ending-revolution";
    badge = "ENDING 01 // TRUTH REVEALED";
    title = "🔥 革命の内部告発者";
    desc =
      "莫大な報酬を蹴り、すべての機密と認証ハッシュを世論へ解き放った。<br>" +
      "巨大組織『VOID』は崩壊し、市民は監視社会からの解放を勝ち取った。";
  } else if (leakedCount === 0) {
    routeClass = "ending-syndicate";
    badge = "ENDING 02 // SHADOW ARCHITECT";
    title = "👑 闇のシンジケート幹部";
    desc =
      "すべての契約を冷徹に完遂し、莫大なXMRと闇社会の信頼を手に入れた。<br>" +
      "あなたは『VOID』の新たな設計者（アーキテクト）として世界を裏から支配する。";
  }

  const overlay = document.createElement("div");
  overlay.id = "ending-overlay";
  overlay.innerHTML = `
    <div class="ending-box ${routeClass}">
      <div class="ending-badge">${badge}</div>
      <h1 class="ending-title">${title}</h1>
      <p class="ending-desc">${desc}</p>
      <div class="ending-stats">
        <div class="ending-stat">
          <span>🕶️ 最終ウォレット</span>
          <strong>${xmr} XMR</strong>
        </div>
        <div class="ending-stat">
          <span>📈 世論・影響力</span>
          <strong>${impact}%</strong>
        </div>
      </div>
      <div class="ending-actions">
        <button class="btn btn-secondary" onclick="document.getElementById('ending-overlay').remove()">
          💻 デスクトップに戻る
        </button>
        <button class="btn btn-primary" onclick="resetAllSaveData(false)">
          🔄 別ルートでやり直す
        </button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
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
  if (appId === "settings") return renderSettingsApp();
  if (appId === "sns") return renderChatterApp();
  if (appId === "terminal") return renderTerminalApp();
  if (appId === "files") return renderFilesApp();
  if (appId === "darkweb") return renderMarketApp();
  if (appId === "taskmanager") return renderTaskManagerApp();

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
  if (traceState.isGameOver) return;
  const meta = APP_META[appId];
  if (!meta) return;

  if (openWindows[appId]) {
    if (appId !== "terminal") {
      const body = openWindows[appId].querySelector(".window-body");
      body.innerHTML = getAppContentHtml(appId);
      if (appId === "settings") bindWallpaperInput();
      if (appId === "sns" && typeof initChatterScrollBehavior === "function") {
        initChatterScrollBehavior();
      }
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
    <div class="win-resize-handle win-resize-e" data-dir="e"></div>
    <div class="win-resize-handle win-resize-s" data-dir="s"></div>
    <div class="win-resize-handle win-resize-se" data-dir="se" title="ドラッグでサイズ変更"></div>
  `;

  desktopEl.appendChild(win);
  openWindows[appId] = win;

  if (appId === "settings") bindWallpaperInput();
  if (appId === "terminal") initTerminalEvents();
  if (appId === "sns" && typeof initChatterScrollBehavior === "function") {
    initChatterScrollBehavior();
  }

  win.addEventListener("pointerdown", () => focusWindow(appId));
  setupWindowDrag(win);
  setupWindowResize(win);

  updateDockIndicators();
  focusWindow(appId);

  if (appId !== "taskmanager" && typeof refreshTaskManagerApp === "function") {
    refreshTaskManagerApp();
  }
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

  if (appId !== "taskmanager" && typeof refreshTaskManagerApp === "function") {
    refreshTaskManagerApp();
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

/* --- ウィンドウの自由リサイズ（右端・下端・右下角） --- */
function setupWindowResize(win) {
  const handles = win.querySelectorAll(".win-resize-handle");
  const minW = 300;
  const minH = 240;

  handles.forEach((handle) => {
    let isResizing = false;
    let startX = 0;
    let startY = 0;
    let startW = 0;
    let startH = 0;
    const dir = handle.dataset.dir;

    handle.addEventListener("pointerdown", (e) => {
      if (win.classList.contains("maximized")) return;
      e.stopPropagation();
      isResizing = true;
      const rect = win.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startW = rect.width;
      startH = rect.height;
      handle.setPointerCapture(e.pointerId);
    });

    handle.addEventListener("pointermove", (e) => {
      if (!isResizing) return;
      const rect = win.getBoundingClientRect();
      const maxW = Math.max(minW, window.innerWidth - rect.left - 8);
      const maxH = Math.max(minH, window.innerHeight - rect.top - 8);

      if (dir === "e" || dir === "se") {
        const nextW = Math.min(maxW, Math.max(minW, startW + (e.clientX - startX)));
        win.style.width = `${nextW}px`;
      }
      if (dir === "s" || dir === "se") {
        const nextH = Math.min(maxH, Math.max(minH, startH + (e.clientY - startY)));
        win.style.height = `${nextH}px`;
      }
    });

    handle.addEventListener("pointerup", () => {
      isResizing = false;
    });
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

    <div class="setting-section">
      <h3>🗑️ セーブデータ管理</h3>
      <p class="setting-desc">XMR残高・購入済みツール・ダウンロードファイル・依頼の進行状況をすべてリセットします。</p>
      <div class="btn-row">
        <button class="btn btn-danger" onclick="resetAllSaveData(true)">
          🔄 最初からやり直す（全データ初期化）
        </button>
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
initTraceUI();
startTraceLoop();
startMonitorLoop();
