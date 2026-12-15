const TASKMGR_STORAGE_KEYS = {
  ACTIVE_TOOLS: "shadow_os_active_tools"
};

const OS_BASE_RAM = 1.5; // システムカーネル基本メモリ (GB)
let isKernelPanicking = false;
let oomDangerTicks = 0;

// アプリウィンドウごとの個別リソース消費量
const APP_RESOURCE_PROFILE = {
  sns: { procName: "chatter_client", ram: 0.8, baseCpu: 7 },
  darkweb: { procName: "onion_browser", ram: 0.7, baseCpu: 6 },
  files: { procName: "file_explorer", ram: 0.4, baseCpu: 3 },
  terminal: { procName: "shadow_tty", ram: 0.3, baseCpu: 4 },
  settings: { procName: "sys_settings", ram: 0.3, baseCpu: 2 },
  taskmanager: { procName: "activity_monitor", ram: 0.3, baseCpu: 3 }
};

/* --- 一時的なCPU/RAMスパイク（瞬間負荷）管理 --- */
const processLoadSpikes = [];

function boostProcessLoad(procId, cpuDelta = 0, ramDelta = 0, durationMs = 2500) {
  const expireAt = Date.now() + durationMs;
  processLoadSpikes.push({ procId, cpuDelta, ramDelta, expireAt });
  checkMemoryPressure();
  refreshTaskManagerApp();

  setTimeout(() => {
    pruneExpiredSpikes();
    refreshTaskManagerApp();
  }, durationMs + 50);
}

function pruneExpiredSpikes() {
  const now = Date.now();
  for (let i = processLoadSpikes.length - 1; i >= 0; i--) {
    if (processLoadSpikes[i].expireAt <= now) {
      processLoadSpikes.splice(i, 1);
    }
  }
}

function getProcessSpike(procId) {
  pruneExpiredSpikes();
  let cpu = 0;
  let ram = 0;
  for (const s of processLoadSpikes) {
    if (s.procId === procId) {
      cpu += s.cpuDelta;
      ram += s.ramDelta;
    }
  }
  return {
    cpu,
    ram: Math.round(ram * 10) / 10
  };
}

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

/* --- 稼働中の全プロセス一覧を組み立て（使用率順にソート） --- */
function getRunningProcesses() {
  const spec = typeof getHardwareSpec === "function" ? getHardwareSpec() : { cpuCores: 2 };
  const coreFactor = 2 / Math.max(1, spec.cpuCores || 2);
  const isRemote = typeof terminalState !== "undefined" && terminalState.host !== "localhost";
  const proxyOn = typeof terminalState !== "undefined" && terminalState.proxyActive;

  const list = [];

  // 1. システムカーネルプロセス
  const sysJitter = Math.floor(Math.random() * 3);
  const sysSpike = getProcessSpike("system_kernel");
  list.push({
    id: "system_kernel",
    kind: "system",
    name: "System (shadow_kerneld)",
    pid: 4,
    ram: Math.round((OS_BASE_RAM + sysSpike.ram) * 10) / 10,
    cpu: Math.max(1, Math.round((4 + sysJitter + sysSpike.cpu) * coreFactor)),
    canKill: false,
    badge: "SYSTEM"
  });

  // 2. 開いているOSウィンドウプロセス
  const openAppIds = typeof openWindows !== "undefined" ? Object.keys(openWindows) : [];
  openAppIds.forEach((appId, idx) => {
    const meta = (typeof APP_META !== "undefined" && APP_META[appId])
      ? APP_META[appId]
      : { name: appId };
    const prof = APP_RESOURCE_PROFILE[appId] || { procName: appId, ram: 0.5, baseCpu: 4 };
    const extraCpu = (appId === "terminal" && isRemote) ? 16 : 0;
    const jitter = Math.floor(Math.random() * 3) - 1;
    const spike = getProcessSpike(appId);

    list.push({
      id: appId,
      kind: "app",
      name: `${meta.name} (${prof.procName})`,
      pid: 1024 + idx * 16,
      ram: Math.round((prof.ram + spike.ram) * 10) / 10,
      cpu: Math.max(1, Math.round((prof.baseCpu + extraCpu + jitter + spike.cpu) * coreFactor)),
      canKill: appId !== "taskmanager",
      badge: appId === "taskmanager" ? "監視中" : ""
    });
  });

  // 3. 稼働中の購入済みツールプロセス
  const activeIds = getActiveTools();
  const allTools = typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : [];
  activeIds.forEach((toolId, idx) => {
    const tool = allTools.find((t) => t.id === toolId);
    if (!tool) return;

    let baseCpu = Math.max(6, Math.round((tool.ram || 1) * 7));
    if (toolId === "ghost_proxy" && proxyOn) baseCpu += 12;
    if (toolId === "scanner_pro" && isRemote) baseCpu += 8;
    const jitter = Math.floor(Math.random() * 4) - 1;
    const spike = getProcessSpike(tool.id);

    list.push({
      id: tool.id,
      kind: "tool",
      name: `${tool.unlockCmd}.bin (${tool.name})`,
      pid: 4100 + idx * 24,
      ram: Math.round(((tool.ram || 1.0) + spike.ram) * 10) / 10,
      cpu: Math.max(1, Math.round((baseCpu + jitter + spike.cpu) * coreFactor)),
      canKill: true,
      badge: ""
    });
  });

  list.sort((a, b) => {
    if (b.ram !== a.ram) return b.ram - a.ram;
    return b.cpu - a.cpu;
  });

  return list;
}

/* --- 現在の合計RAM・スワップ・使用率を取得 --- */
function getRawUsedRam() {
  const total = getRunningProcesses().reduce((sum, p) => sum + p.ram, 0);
  return Math.round(total * 10) / 10;
}

function getUsedRam() {
  const spec = typeof getHardwareSpec === "function" ? getHardwareSpec() : { ramMax: 8 };
  return Math.min(spec.ramMax, getRawUsedRam());
}

function getFreeRam() {
  const spec = typeof getHardwareSpec === "function" ? getHardwareSpec() : { ramMax: 8 };
  return Math.max(0, Math.round((spec.ramMax - getRawUsedRam()) * 10) / 10);
}

function getMemoryPressure() {
  const spec = typeof getHardwareSpec === "function" ? getHardwareSpec() : { ramMax: 8 };
  const rawRam = getRawUsedRam();
  const ratio = rawRam / Math.max(1, spec.ramMax);
  const percent = Math.min(100, Math.round(ratio * 100));

  // 80%以上でSSDスワップ領域へ退避開始（最大 +2.0GB まで耐える）
  const swapThreshold = spec.ramMax * 0.8;
  const swapUsed = rawRam > swapThreshold
    ? Math.round((rawRam - swapThreshold) * 10) / 10
    : 0;
  const swapMax = 2.0;
  const isSwapping = swapUsed > 0;
  const isOverloaded = rawRam > spec.ramMax;

  return {
    rawRam,
    ramMax: spec.ramMax,
    percent,
    swapUsed,
    swapMax,
    isSwapping,
    isOverloaded
  };
}

/* --- スワッピングによるシステム遅延時間 (ms) --- */
function getSystemLagMs() {
  const mem = getMemoryPressure();
  if (mem.rawRam >= mem.ramMax) return 1800; // 100%張り付き：強烈なラグ (1.8秒)
  if (mem.isSwapping) return 900;          // 80%〜99%：スワップ発生ラグ (0.9秒)
  return 0;
}

/* --- 現在の合計CPU使用率 (%) --- */
function getCpuUsage() {
  const mem = getMemoryPressure();
  const swapPenalty = mem.isSwapping ? 15 : 0;
  const total = getRunningProcesses().reduce((sum, p) => sum + p.cpu, 0) + swapPenalty;
  return Math.min(100, Math.max(2, total));
}

/* --- メモリ限界監視 ＆ ブルースクリーン（Kernel Panic）発動 --- */
function checkMemoryPressure() {
  if (isKernelPanicking) return;
  if (typeof traceState !== "undefined" && traceState.isGameOver) return;

  const mem = getMemoryPressure();

  // 物理RAMを完全に超過（スワップ枯渇）したら即BSOD
  if (mem.rawRam > mem.ramMax + 0.3) {
    triggerKernelPanic("MEMORY_MANAGEMENT_OVERFLOW (Swap Exhausted)");
    return;
  }

  // 100%ピッタリ張り付き状態が続く場合も3カウント（約4.5秒）でBSOD
  if (mem.percent >= 100) {
    oomDangerTicks += 1;
    if (oomDangerTicks === 1 && typeof showToast === "function") {
      showToast("⚠️ RAM 100%！スワップ限界寸前！不要なプロセスを終了してください！");
    }
    if (oomDangerTicks >= 3) {
      triggerKernelPanic("CRITICAL_PROCESS_DIED (OOM Thrashing Timeout)");
    }
  } else {
    oomDangerTicks = 0;
  }
}

/* --- ブルースクリーン（BSOD / Kernel Panic）演出 ＆ 強制再起動 --- */
function triggerKernelPanic(stopCode = "KERNEL_DATA_INPAGE_ERROR") {
  if (isKernelPanicking) return;
  isKernelPanicking = true;
  oomDangerTicks = 0;

  const wasRemote = typeof terminalState !== "undefined" && terminalState.host !== "localhost";

  // 1. 全ツールプロセスを強制終了
  saveActiveTools([]);
  processLoadSpikes.length = 0;

  // 2. プロキシ・リモート接続を強制切断し、異常終了ログでTRACE上昇
  if (typeof terminalState !== "undefined") {
    terminalState.proxyActive = false;
    if (wasRemote) {
      terminalState.host = "localhost";
      if (typeof VIRTUAL_NETWORK !== "undefined") {
        terminalState.cwd = VIRTUAL_NETWORK.localhost.home;
      }
      if (typeof pushTermLog === "function") {
        pushTermLog("\n[KERNEL PANIC] メモリ枯渇によりシステムが強制再起動しました。リモート接続は異常切断されました。", "error");
      }
      if (typeof updateTerminalView === "function") updateTerminalView();
    }
  }

  // ペナルティ：TRACE上昇（リモート接続中なら +20%、ローカルなら +8%）
  if (typeof addTrace === "function") {
    addTrace(wasRemote ? 20 : 8);
  }

  // 3. ブルースクリーンオーバーレイ表示
  const bsod = document.createElement("div");
  bsod.id = "bsod-overlay";
  bsod.style.cssText = `
    position: fixed; inset: 0; z-index: 99999;
    background: #005a9e; color: #ffffff;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", monospace;
    display: flex; flex-direction: column; justify-content: center;
    padding: 10vw; box-sizing: border-box; user-select: none;
  `;
  bsod.innerHTML = `
    <div style="font-size: 64px; font-weight: 700; margin-bottom: 16px;">:(</div>
    <div style="font-size: 20px; font-weight: 600; line-height: 1.5; margin-bottom: 20px;">
      SHADOW_OS に問題が発生したため、強制再起動しています。<br>
      メモリ領域（RAM / Swap）が完全に枯渇しました。
    </div>
    <div style="font-size: 13px; opacity: 0.9; line-height: 1.7; font-family: monospace;">
      停止コード: ${stopCode}<br>
      システム修復: 全常駐ツールを強制終了しました / 異常切断痕跡により TRACE +${wasRemote ? 20 : 8}%<br>
      再起動中...
    </div>
  `;
  document.body.appendChild(bsod);

  // 4. 3.2秒後に復旧
  setTimeout(() => {
    bsod.remove();
    isKernelPanicking = false;
    refreshTaskManagerApp();
    if (typeof refreshFilesApp === "function") refreshFilesApp();
    if (typeof showToast === "function") {
      showToast("🔄 システムが再起動しました（全ツール停止済み）");
    }
  }, 3200);
}

/* --- ツールの起動（Enable） --- */
function startToolProcess(toolId, silent = false) {
  const tool = (typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : []).find((t) => t.id === toolId);
  if (!tool) return false;

  if (typeof hasTool === "function" && !hasTool(toolId)) {
    if (!silent && typeof showToast === "function") showToast("⚠️ 未導入のプログラムです");
    return false;
  }

  const active = getActiveTools();
  if (active.includes(toolId)) return true;

  const freeRam = getFreeRam();
  if (freeRam < tool.ram) {
    if (!silent && typeof showToast === "function") {
      showToast(`⚠️ メモリ不足！あと ${(tool.ram - freeRam).toFixed(1)} GB 空けてください`);
    }
    refreshTaskManagerApp();
    if (typeof refreshFilesApp === "function") refreshFilesApp();
    return false;
  }

  active.push(toolId);
  saveActiveTools(active);
  boostProcessLoad(toolId, 18, 0.2, 2000);
  if (typeof refreshFilesApp === "function") refreshFilesApp();

  if (!silent && typeof showToast === "function") {
    showToast(`▶️ ${tool.unlockCmd}.bin を起動しました（RAM ${tool.ram} GB）`);
  }
  return true;
}

/* --- ツールの停止（Kill） --- */
function stopToolProcess(toolId) {
  const tool = (typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : []).find((t) => t.id === toolId);
  const next = getActiveTools().filter((id) => id !== toolId);
  saveActiveTools(next);

  if (toolId === "ghost_proxy" && typeof terminalState !== "undefined" && terminalState.proxyActive) {
    terminalState.proxyActive = false;
    if (typeof updateTerminalView === "function") updateTerminalView();
  }

  refreshTaskManagerApp();
  if (typeof refreshFilesApp === "function") refreshFilesApp();

  if (tool && typeof showToast === "function") {
    showToast(`⏹️ ${tool.unlockCmd}.bin を終了しました（RAM +${tool.ram} GB 解放）`);
  }
}

/* --- タスクマネージャーからのプロセス終了統一ハンドラ --- */
function terminateProcess(kind, id) {
  if (kind === "tool") {
    stopToolProcess(id);
  } else if (kind === "app" && typeof closeApp === "function") {
    closeApp(id);
    refreshTaskManagerApp();
    if (typeof showToast === "function") {
      showToast(`🛑 プロセス (${id}) を終了しました`);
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

  const processes = getRunningProcesses();
  const mem = getMemoryPressure();
  const swapPenalty = mem.isSwapping ? 15 : 0;
  const cpu = Math.min(100, Math.max(2, processes.reduce((s, p) => s + p.cpu, 0) + swapPenalty));
  const usedRam = Math.min(spec.ramMax, mem.rawRam);
  const freeRam = Math.max(0, Math.round((spec.ramMax - mem.rawRam) * 10) / 10);

  const usedSsd = typeof getUsedSsd === "function" ? getUsedSsd() : 18;
  const ssdPercent = Math.min(100, Math.round((usedSsd / spec.ssdMax) * 100));

  const rowsHtml = processes.map((proc) => {
    const ramShare = Math.round((proc.ram / spec.ramMax) * 100);
    const highMem = proc.ram >= 1.5;

    return `
      <div class="tm-table-row">
        <div class="tm-col-name">
          <span class="tm-proc-title">${proc.name}</span>
          <span class="tm-proc-pid">PID: ${proc.pid}</span>
        </div>
        <div class="tm-col-cpu ${proc.cpu >= 20 ? "high" : ""}">${proc.cpu}%</div>
        <div class="tm-col-ram ${highMem ? "high" : ""}">
          ${proc.ram.toFixed(1)} GB <span class="tm-ram-pct">(${ramShare}%)</span>
        </div>
        <div class="tm-col-act">
          ${proc.canKill
            ? `<button class="btn btn-danger btn-sm" onclick="terminateProcess('${proc.kind}', '${proc.id}')">終了</button>`
            : `<span class="tm-self-badge">${proc.badge}</span>`
          }
        </div>
      </div>
    `;
  }).join("");

  const warningBanner = mem.isSwapping
    ? `<div style="background:rgba(245,158,11,0.16); border:1px solid rgba(245,158,11,0.45); color:#fbbf24; padding:8px 10px; border-radius:8px; font-size:12px; margin-bottom:10px;">
        ⚠️ <strong>スワッピング発生中 (Swap ${mem.swapUsed.toFixed(1)} GB)</strong>：メモリ不足により処理速度が低下しています。100%を超過するとBSODが発生します！
       </div>`
    : "";

  return `
    <div class="tm-app">
      ${warningBanner}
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
            <span class="tm-metric-label">🧠 RAM (空 ${freeRam.toFixed(1)}GB)</span>
            <span class="tm-metric-val ${mem.percent >= 80 ? "danger" : ""}">${usedRam.toFixed(1)}/${spec.ramMax}GB (${mem.percent}%)</span>
          </div>
          <div class="market-bar-track">
            <div class="market-bar-fill ${mem.percent >= 80 ? "danger" : ""}" style="width:${mem.percent}%"></div>
          </div>
        </div>

        <div class="tm-metric-card">
          <div class="tm-metric-top">
            <span class="tm-metric-label">💾 ディスク (SSD)</span>
            <span class="tm-metric-val">${usedSsd}/${spec.ssdMax}GB</span>
          </div>
          <div class="market-bar-track">
            <div class="market-bar-fill ${ssdPercent >= 85 ? "danger" : ""}" style="width:${ssdPercent}%"></div>
          </div>
        </div>
      </div>

      <div class="tm-table-wrap">
        <div class="tm-table-header">
          <div class="tm-col-name">プロセス名 (${processes.length})</div>
          <div class="tm-col-cpu">CPU</div>
          <div class="tm-col-ram">メモリ ▼</div>
          <div class="tm-col-act">操作</div>
        </div>
        <div class="tm-table-body">
          ${rowsHtml}
        </div>
      </div>
    </div>
  `;
}
