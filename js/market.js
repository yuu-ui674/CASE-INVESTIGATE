const MARKET_STORAGE_KEYS = {
  OWNED_TOOLS: "shadow_os_owned_tools",
  HARDWARE: "shadow_os_hardware"
};

// 将来のパーツ増設・タスクマネージャー連動を見据えたデフォルトPCスペック
const DEFAULT_HARDWARE_SPEC = {
  ramMax: 8,       // 最大メモリ (GB)
  ssdMax: 64,      // 最大SSD容量 (GB)
  ssdBaseUsed: 18, // OS本体が占有しているSSD容量 (GB)
  cpuCores: 2      // CPUコア数
};

/* --- ハードウェアスペック取得・保存 --- */
function getHardwareSpec() {
  try {
    const saved = localStorage.getItem(MARKET_STORAGE_KEYS.HARDWARE);
    if (!saved) return { ...DEFAULT_HARDWARE_SPEC };
    return { ...DEFAULT_HARDWARE_SPEC, ...JSON.parse(saved) };
  } catch (e) {
    return { ...DEFAULT_HARDWARE_SPEC };
  }
}

function saveHardwareSpec(spec) {
  localStorage.setItem(MARKET_STORAGE_KEYS.HARDWARE, JSON.stringify(spec));
}

/* --- 所持ツール管理 --- */
function getOwnedTools() {
  try {
    const saved = localStorage.getItem(MARKET_STORAGE_KEYS.OWNED_TOOLS);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function hasTool(toolId) {
  return getOwnedTools().includes(toolId);
}

/* --- SSD使用量・空き容量の計算 --- */
function getUsedSsd() {
  const spec = getHardwareSpec();
  const ownedIds = getOwnedTools();
  const toolsSsd = TOOLS_DATA
    .filter((tool) => ownedIds.includes(tool.id))
    .reduce((sum, tool) => sum + (tool.ssd || 0), 0);
  return spec.ssdBaseUsed + toolsSsd;
}

function getFreeSsd() {
  const spec = getHardwareSpec();
  return Math.max(0, spec.ssdMax - getUsedSsd());
}

/* --- OnionMarket画面の再描画 --- */
function refreshMarketApp() {
  if (typeof openWindows !== "undefined" && openWindows.darkweb) {
    const body = openWindows.darkweb.querySelector(".window-body");
    if (body) body.innerHTML = renderMarketApp();
  }
}

/* --- ツール購入処理（XMRとSSD空き容量のみ制限、RAM空きがあれば自動常駐起動） --- */
function buyTool(toolId) {
  const tool = TOOLS_DATA.find((t) => t.id === toolId);
  if (!tool) return;

  if (hasTool(toolId)) {
    if (typeof showToast === "function") showToast("すでにインストール済みです");
    return;
  }

  const currentXmr = getWalletXmr();
  if (currentXmr < tool.price) {
    if (typeof showToast === "function") showToast("⚠️ XMR残高が不足しています");
    return;
  }

  const freeSsd = getFreeSsd();
  if (freeSsd < tool.ssd) {
    if (typeof showToast === "function") showToast("⚠️ SSDの空き容量が不足しています");
    return;
  }

  const owned = getOwnedTools();
  owned.push(tool.id);
  localStorage.setItem(MARKET_STORAGE_KEYS.OWNED_TOOLS, JSON.stringify(owned));

  // XMR減算（os.js側で残高保存＆OnionMarket再描画も走る）
  addWalletXmr(-tool.price);
  refreshMarketApp();

  if (typeof boostProcessLoad === "function") {
    boostProcessLoad("darkweb", 28, 0.5, 2800);
  }

  // RAMに空きがあれば自動で常駐起動
  let autoStarted = false;
  if (typeof startToolProcess === "function") {
    autoStarted = startToolProcess(tool.id, true);
  }
  if (typeof refreshTaskManagerApp === "function") {
    refreshTaskManagerApp();
  }

  if (typeof showToast === "function") {
    if (autoStarted) {
      showToast(`🧅 ${tool.name} を導入・起動！ '${tool.unlockCmd}' が使えます`);
    } else {
      showToast(`🧅 ${tool.name} を導入（RAM不足で停止中。Files または taskmanager で起動してください）`);
    }
  }
}

/* --- OnionMarketアプリ本体のHTML生成 --- */
function renderMarketApp() {
  const xmr = getWalletXmr();
  const spec = getHardwareSpec();
  const usedSsd = getUsedSsd();
  const freeSsd = getFreeSsd();
  const ssdPercent = Math.min(100, Math.round((usedSsd / spec.ssdMax) * 100));

  const cardsHtml = TOOLS_DATA.map((tool) => {
    const owned = hasTool(tool.id);
    const lackXmr = xmr < tool.price;
    const lackSsd = freeSsd < tool.ssd;
    const canBuy = !owned && !lackXmr && !lackSsd;

    let btnLabel = `購入して導入 (${tool.price} XMR)`;
    let btnClass = "btn btn-primary market-buy-btn";
    if (owned) {
      btnLabel = "✅ インストール済み";
      btnClass = "btn btn-secondary market-buy-btn";
    } else if (lackSsd) {
      btnLabel = `SSD容量不足 (要 ${tool.ssd} GB)`;
      btnClass = "btn btn-danger market-buy-btn";
    } else if (lackXmr) {
      btnLabel = `XMR不足 (${tool.price} XMR)`;
      btnClass = "btn btn-secondary market-buy-btn";
    }

    return `
      <article class="market-card ${owned ? "owned" : ""}">
        <div class="market-card-top">
          <div>
            <span class="market-category">${tool.category}</span>
            <h4 class="market-tool-name">${tool.name}</h4>
          </div>
          <span class="market-price">${tool.price} XMR</span>
        </div>

        <p class="market-desc">${tool.desc}</p>

        <div class="market-specs">
          <span class="market-spec-pill">💾 SSD: ${tool.ssd} GB</span>
          <span class="market-spec-pill">🧠 稼働RAM目安: ${tool.ram} GB</span>
          <span class="market-spec-pill cmd">💻 ${tool.unlockCmd}</span>
        </div>

        <button class="${btnClass}" onclick="buyTool('${tool.id}')" ${canBuy ? "" : "disabled"}>
          ${btnLabel}
        </button>
      </article>
    `;
  }).join("");

  return `
    <div class="market-app">
      <div class="market-status-grid">
        <div class="market-stat-box">
          <div class="market-stat-label">🕶️ Anonymous Wallet</div>
          <div class="market-stat-value xmr">${xmr} XMR</div>
        </div>
        <div class="market-stat-box">
          <div class="market-stat-label">💾 SSD ストレージ (空き ${freeSsd} GB)</div>
          <div class="market-stat-value">${usedSsd} / ${spec.ssdMax} GB</div>
          <div class="market-bar-track">
            <div class="market-bar-fill ${ssdPercent >= 85 ? "danger" : ""}" style="width:${ssdPercent}%"></div>
          </div>
        </div>
      </div>

      <div class="market-section-title">🧅 ツール一覧（導入すると /home/user/bin に配置）</div>
      <div class="market-list">
        ${cardsHtml}
      </div>
    </div>
  `;
}
