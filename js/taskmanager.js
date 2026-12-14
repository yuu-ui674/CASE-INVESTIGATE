const TASKMGR_STORAGE_KEYS = {
  ACTIVE_TOOLS: "shadow_os_active_tools"
};

const OS_BASE_RAM = 1.5; // システム常駐基本メモリ (GB)
const APP_WINDOW_RAM = 0.5; // 開いているウィンドウ1つあたりのメモリ (GB)

/* --- 常駐起動中ツールIDの取得・保存 --- */
function getActiveTools() {
  try {
    const saved = localStorage.getItem(TASKMGR_STORAGE_KEYS.ACTIVE_TOOLS);
    const parsed = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(parsed)) return [];
    const owned = typeof getOwnedTools === "function" ? getOwnedTools() : [];
    return parsed.filter((id) => owned.includes(id));
  } catch (e) {
    return [];
  }
}

function saveActiveTools(activeIds) {
  localStorage.setItem(TASKMGR_STORAGE_KEYS.ACTIVE_TOOLS, JSON.stringify(activeIds));
}

function isToolRunning(toolId) {
  return getActiveTools().includes(toolId);
}

/* --- 現在のRAM使用量・空き容量の計算 (GB) --- */
function getUsedRam() {
  const openCount = typeof openWindows !== "undefined" ? Object.keys(openWindows).length : 0;
  const appsRam = openCount * APP_WINDOW_RAM;

  const activeIds = getActiveTools();
  const toolsRam = (typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : [])
    .filter((tool) => activeIds.includes(tool.id))
    .reduce((sum, tool) => sum + (tool.ram || 0), 0);

  return Math.round((OS_BASE_RAM + appsRam + toolsRam) * 10) / 10;
}

function getFreeRam() {
  const spec = typeof getHardwareSpec === "function" ? getHardwareSpec() : { ramMax: 8 };
  return Math.max(0, Math.round((spec.ramMax - getUsedRam()) * 10) / 10);
}

/* --- リアルタイムCPU負荷率の算出 (%) --- */
function getCpuUsage() {
  const spec = typeof getHardwareSpec === "function" ? getHardwareSpec() : { cpuCores: 2 };
  const openCount = typeof openWindows !== "undefined" ? Object.keys(openWindows).length : 0;
  const activeCount = getActiveTools().length;
  const isRemote = typeof terminalState !== "undefined" && terminalState.host !== "localhost";
  const proxyOn = typeof terminalState !== "undefined" && terminalState.proxyActive;

  let load = 8 + openCount * 6 + activeCount * 14;
  if (isRemote) load += 24;
  if (proxyOn) load += 10;

  // CPUコア数が増えると負荷が軽減される計算（将来のパーツ増設連動）
  const coreFactor = 2 / Math.max(1, spec.cpuCores || 2);
  const jitter = Math.floor(Math.random() * 7) - 3; // ±3%のリアルな揺らぎ
  return Math.min(99, Math.max(4, Math.round(load * coreFactor + jitter)));
}

/* --- ツールの常駐起動（Enable） --- */
function startToolProcess(toolId, silent = false) {
  const tool = (typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : []).find((t) => t.id === toolId);
  if (!tool) return false;

  if (typeof hasTool === "function" && !hasTool(toolId)) {
    if (!silent && typeof showToast === "function") showToast("⚠️ 未購入のツールです");
    return false;
  }

  const active = getActiveTools();
  if (active.includes(toolId)) return true;

  const freeRam = getFreeRam();
  if (freeRam < tool.ram) {
    if (!silent && typeof showToast === "function") {
      showToast(`⚠️ RAM不足！あと ${(tool.ram - freeRam).toFixed(1)} GB 空けてください`);
    }
    refreshTaskManagerApp();
    return false;
  }

  active.push(toolId);
  saveActiveTools(active);
  refreshTaskManagerApp();

  if (!silent && typeof showToast === "function") {
    showToast(`▶️ ${tool.name} を起動しました（RAM ${tool.ram} GB 使用）`);
  }
  return true;
}

/* --- ツールの停止（Kill） --- */
function stopToolProcess(toolId) {
  const tool = (typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : []).find((t) => t.id === toolId);
  const next = getActiveTools().filter((id) => id !== toolId);
  saveActiveTools(next);

  // GhostProxy停止時はターミナル側のプロキシ状態も自動OFF
  if (toolId === "ghost_proxy" && typeof terminalState !== "undefined" && terminalState.proxyActive) {
    terminalState.proxyActive = false;
    if (typeof updateTerminalView === "function") updateTerminalView();
  }

  refreshTaskManagerApp();
  if (tool && typeof showToast === "function") {
    showToast(`⏹️ ${tool.name} を停止しました（RAM +${tool.ram} GB 解放）`);
  }
}

/* --- 開いているアプリの強制終了 --- */
function killAppProcess(appId) {
  if (typeof closeApp === "function") {
    closeApp(appId);
    refreshTaskManagerApp();
    if (typeof showToast === "function") {
      showToast(`🛑 プロセス (${appId}) を終了しました`);
    }
  }
}

/* --- Activity Monitor画面の再描画 --- */
function refreshTaskManagerApp() {
  if (typeof openWindows !== "undefined" && openWindows.taskmanager) {
    const body = openWindows.taskmanager.querySelector(".window-body");
    if (body) body.innerHTML = renderTaskManagerApp();
  }
}

/* --- Activity Monitor本体のHTML生成 --- */
function renderTaskManagerApp() {
  const spec = typeof getHardwareSpec === "function"
    ? getHardwareSpec()
    : { ramMax: 8, ssdMax: 64, cpuCores: 2 };

  const cpu = getCpuUsage();
  const usedRam = getUsedRam();
  const freeRam = getFreeRam();
  const ramPercent = Math.min(100, Math.round((usedRam / spec.ramMax) * 100));

  const usedSsd = typeof getUsedSsd === "function" ? getUsedSsd() : 18;
  const ssdPercent = Math.min(100, Math.round((usedSsd / spec.ssdMax) * 100));

  const ownedIds = typeof getOwnedTools === "function" ? getOwnedTools() : [];
  const activeIds = getActiveTools();
  const allTools = typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : [];
  const ownedTools = allTools.filter((t) => ownedIds.includes(t.id));

  // 購入済みツール一覧（常駐ON/OFF管理）
  let toolsRowsHtml = "";
  if (ownedTools.length === 0) {
    toolsRowsHtml = `
      <div class="tm-empty">
        インストール済みの闇ツールはありません。<br>
        OnionMarket でツールを購入するとここに表示されます。
      </div>
    `;
  } else {
    toolsRowsHtml = ownedTools.map((tool, idx) => {
      const running = activeIds.includes(tool.id);
      const pid = 4100 + idx * 17;
      const canStart = !running && freeRam >= tool.ram;

      return `
        <div class="tm-row ${running ? "running" : "stopped"}">
          <div class="tm-proc-main">
            <div class="tm-proc-name">
              <span class="tm-dot ${running ? "on" : "off"}"></span>
              ${tool.name}
            </div>
            <div class="tm-proc-sub">
              PID ${pid} ・ cmd: <code>${tool.unlockCmd}</code> ・ 消費RAM: <strong>${tool.ram} GB</strong>
            </div>
          </div>
          <div class="tm-proc-actions">
            ${running
              ? `<button class="btn btn-danger btn-sm" onclick="stopToolProcess('${tool.id}')">Kill</button>`
              : `<button class="btn btn-primary btn-sm" onclick="startToolProcess('${tool.id}')" ${canStart ? "" : "disabled"}>
                   ${canStart ? "起動" : "RAM不足"}
                 </button>`
            }
          </div>
        </div>
      `;
    }).join("");
  }

  // 起動中OSアプリウィンドウ一覧
  const openAppIds = typeof openWindows !== "undefined" ? Object.keys(openWindows) : [];
  const appRowsHtml = openAppIds.map((appId, idx) => {
    const meta = (typeof APP_META !== "undefined" && APP_META[appId])
      ? APP_META[appId]
      : { name: appId, icon: "📦" };
    const pid = 1020 + idx * 12;
    const isSelf = appId === "taskmanager";

    return `
      <div class="tm-row running">
        <div class="tm-proc-main">
          <div class="tm-proc-name">${meta.icon} ${meta.name}</div>
          <div class="tm-proc-sub">PID ${pid} ・ UIプロセス ・ 消費RAM: <strong>${APP_WINDOW_RAM} GB</strong></div>
        </div>
        <div class="tm-proc-actions">
          ${isSelf
            ? `<span class="tm-self-badge">監視中</span>`
            : `<button class="btn btn-secondary btn-sm" onclick="killAppProcess('${appId}')">終了</button>`
          }
        </div>
      </div>
    `;
  }).join("");

  return `
    <div class="tm-app">
      <!-- ハードウェアリソースメーター -->
      <div class="tm-metrics-grid">
        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">⚡ CPU (${spec.cpuCores} Cores)</span>
            <span class="tm-metric-val ${cpu >= 80 ? "danger" : ""}">${cpu}%</span>
          </div>
          <div class="market-bar-track">
            <div class="market-bar-fill ${cpu >= 80 ? "danger" : ""}" style="width:${cpu}%"></div>
          </div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">🧠 RAM (空き ${freeRam.toFixed(1)} GB)</span>
            <span class="tm-metric-val ${ramPercent >= 85 ? "danger" : ""}">${usedRam.toFixed(1)} / ${spec.ramMax} GB</span>
          </div>
          <div class="market-bar-track">
            <div class="market-bar-fill ${ramPercent >= 85 ? "danger" : ""}" style="width:${ramPercent}%"></div>
          </div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">💾 SSD ストレージ</span>
            <span class="tm-metric-val">${usedSsd} / ${spec.ssdMax} GB</span>
          </div>
          <div class="market-bar-track">
            <div class="market-bar-fill ${ssdPercent >= 85 ? "danger" : ""}" style="width:${ssdPercent}%"></div>
          </div>
        </div>
      </div>

      <!-- 闇ツール常駐プロセス管理 -->
      <div class="tm-section">
        <div class="tm-section-header">
          <span>🧅 バックグラウンド・ツール (常駐中のみTerminalで使用可)</span>
        </div>
        <div class="tm-list">
          ${toolsRowsHtml}
        </div>
      </div>

      <!-- OSウィンドウ・システムプロセス -->
      <div class="tm-section">
        <div class="tm-section-header">
          <span>🖥️ システム＆起動中アプリ (OS基本消費: ${OS_BASE_RAM} GB)</span>
        </div>
        <div class="tm-list">
          <div class="tm-row system">
            <div class="tm-proc-main">
              <div class="tm-proc-name"> shadow_kerneld</div>
              <div class="tm-proc-sub">PID 1 ・ システム常駐 ・ 消費RAM: <strong>${OS_BASE_RAM} GB</strong></div>
            </div>
            <div class="tm-proc-actions">
              <span class="tm-self-badge">SYSTEM</span>
            </div>
          </div>
          ${appRowsHtml}
        </div>
      </div>
    </div>
  `;
}
