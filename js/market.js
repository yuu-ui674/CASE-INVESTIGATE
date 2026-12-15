const MARKET_STORAGE_KEYS = {
  OWNED_TOOLS: "shadow_os_owned_tools",
  HARDWARE: "shadow_os_hardware",
  SOLD_FILES: "shadow_os_sold_files",
  TOTAL_EARNED: "shadow_os_total_earned_xmr"
};

const DEFAULT_HARDWARE_SPEC = {
  ramMax: 8,       // 最大メモリ (GB)
  ssdMax: 64,      // 最大SSD容量 (GB)
  ssdBaseUsed: 18, // OS本体が占有しているSSD容量 (GB)
  cpuCores: 2      // CPUコア数
};

const marketState = {
  activeTab: "sell" // "sell" | "tools" | "hardware"
};

// 高値買取ターゲット一覧（秘匿保持のまま持ち込むと超高値で売れる）
const BLACK_MARKET_CONTRACTS = [
  {
    fileName: "sirius_project_x.dat",
    title: "シリウスAI 極秘アルゴリズム設計書",
    targetIp: "192.168.44.10",
    hint: "元研究員のテストサーバー（弱脆弱性・ハッシュ不要）",
    price: 600,
    rank: "TIER 1"
  },
  {
    fileName: "puppet_master_log.dat",
    title: "スポンサー極秘送金ログ (VOID関連)",
    targetIp: "10.88.12.50",
    hint: "シリウス中枢GW（※TIER 1データの[認証ハッシュ]が必要）",
    price: 1800,
    rank: "TIER 2"
  },
  {
    fileName: "syndicate_ledger.dat",
    title: "VOID マスター台帳 (政財界トップ42名)",
    targetIp: "203.0.113.99",
    hint: "VOID最深部（※TIER 2データの[認証ハッシュ]が必要）",
    price: 4500,
    rank: "TIER 3"
  }
];

// ハードウェア増設パーツ定義
const HARDWARE_UPGRADES = [
  {
    id: "ram_16",
    part: "ramMax",
    targetVal: 16,
    reqVal: 8,
    name: "DDR5 メモリ増設 (8GB → 16GB)",
    desc: "物理RAMを16GBへ拡張。複数ツール同時起動時のスワップ遅延とBSODを大幅に防ぎます。",
    price: 900
  },
  {
    id: "ram_32",
    part: "ramMax",
    targetVal: 32,
    reqVal: 16,
    name: "DDR5 メモリ増設 (16GB → 32GB)",
    desc: "物理RAMを32GBへ拡張。高負荷の並列解析も余裕でこなすプロ仕様。",
    price: 2400
  },
  {
    id: "ram_64",
    part: "ramMax",
    targetVal: 64,
    reqVal: 32,
    name: "ワークステーション級RAM (32GB → 64GB)",
    desc: "物理RAMを64GBへ拡張。メモリ枯渇（BSOD）の恐怖から完全に解放されます。",
    price: 5200
  },
  {
    id: "cpu_4",
    part: "cpuCores",
    targetVal: 4,
    reqVal: 2,
    name: "CPU換装 (2 Cores → 4 Cores)",
    desc: "処理コアを倍増させ、ハッキング時のCPU負荷を半減させます。",
    price: 1100
  },
  {
    id: "cpu_8",
    part: "cpuCores",
    targetVal: 8,
    reqVal: 4,
    name: "量子演算補助CPU (4 Cores → 8 Cores)",
    desc: "8コア並列処理により、高負荷ツール稼働中でもシステムを軽快に保ちます。",
    price: 3200
  },
  {
    id: "ssd_128",
    part: "ssdMax",
    targetVal: 128,
    reqVal: 64,
    name: "NVMe SSD 換装 (64GB → 128GB)",
    desc: "ストレージ容量を128GBへ拡張。大型ツールの導入枠を増やします。",
    price: 750
  },
  {
    id: "ssd_256",
    part: "ssdMax",
    targetVal: 256,
    reqVal: 128,
    name: "NVMe SSD 換装 (128GB → 256GB)",
    desc: "ストレージ容量を256GBへ拡張。",
    price: 2000
  }
];

/* --- インフレ価格計算（ツール価格を5倍に調整） --- */
function getInflatedToolPrice(tool) {
  return Math.round((tool.price || 100) * 5);
}

/* --- 売却済みファイル・累計売上の管理 --- */
function getSoldFiles() {
  try {
    const saved = localStorage.getItem(MARKET_STORAGE_KEYS.SOLD_FILES);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function markFileSold(fileName, earnedXmr) {
  const sold = getSoldFiles();
  if (!sold.includes(fileName)) {
    sold.push(fileName);
    localStorage.setItem(MARKET_STORAGE_KEYS.SOLD_FILES, JSON.stringify(sold));
  }
  const prevTotal = Number(localStorage.getItem(MARKET_STORAGE_KEYS.TOTAL_EARNED)) || 0;
  localStorage.setItem(MARKET_STORAGE_KEYS.TOTAL_EARNED, String(prevTotal + earnedXmr));
}

function getTotalEarnedXmr() {
  return Number(localStorage.getItem(MARKET_STORAGE_KEYS.TOTAL_EARNED)) || 0;
}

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
  const toolsSsd = (typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : [])
    .filter((tool) => ownedIds.includes(tool.id))
    .reduce((sum, tool) => sum + (tool.ssd || 0), 0);
  return spec.ssdBaseUsed + toolsSsd;
}

function getFreeSsd() {
  const spec = getHardwareSpec();
  return Math.max(0, spec.ssdMax - getUsedSsd());
}

/* --- タブ切り替え --- */
function switchMarketTab(tab) {
  marketState.activeTab = tab;
  refreshMarketApp();
}

/* --- OnionMarket画面の再描画 --- */
function refreshMarketApp() {
  if (typeof openWindows !== "undefined" && openWindows.darkweb) {
    const body = openWindows.darkweb.querySelector(".window-body");
    if (body) body.innerHTML = renderMarketApp();
  }
}

/* --- 機密データの秘匿売却処理 --- */
function sellSecretFile(fileName) {
  const contract = BLACK_MARKET_CONTRACTS.find((c) => c.fileName === fileName);
  if (!contract) return;

  if (getSoldFiles().includes(fileName)) {
    if (typeof showToast === "function") showToast("⚠️ このデータはすでに売却済みです");
    return;
  }

  const leaked = typeof getLeakedFiles === "function" ? getLeakedFiles() : [];
  if (leaked.includes(fileName)) {
    if (typeof showToast === "function") showToast("❌ Chatterで公開済みのため市場価値がありません");
    return;
  }

  if (typeof ensureLocalDownloadsLoaded === "function") ensureLocalDownloadsLoaded();
  const downloads = VIRTUAL_NETWORK?.localhost?.fs?.children?.home?.children?.user?.children?.downloads?.children;
  if (!downloads || !downloads[fileName]) {
    if (typeof showToast === "function") showToast("⚠️ Downloadsに対象ファイルがありません");
    return;
  }

  markFileSold(fileName, contract.price);
  const newBalance = addWalletXmr(contract.price);

  if (typeof boostProcessLoad === "function") {
    boostProcessLoad("darkweb", 24, 0.4, 2400);
  }
  refreshMarketApp();

  if (typeof showToast === "function") {
    showToast(`💰 秘匿データ売却成立！ +${contract.price} XMR（残高: ${newBalance} XMR）`);
  }
}

/* --- ツール購入処理 --- */
function buyTool(toolId) {
  const tool = TOOLS_DATA.find((t) => t.id === toolId);
  if (!tool) return;

  if (hasTool(toolId)) {
    if (typeof showToast === "function") showToast("すでにインストール済みです");
    return;
  }

  const price = getInflatedToolPrice(tool);
  const currentXmr = getWalletXmr();
  if (currentXmr < price) {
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

  addWalletXmr(-price);
  refreshMarketApp();

  if (typeof boostProcessLoad === "function") {
    boostProcessLoad("darkweb", 28, 0.5, 2800);
  }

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
      showToast(`🧅 ${tool.name} を導入（RAM不足で停止中。taskmanager で調整してください）`);
    }
  }
}

/* --- ハードウェア増設購入処理 --- */
function buyHardwareUpgrade(upgradeId) {
  const upg = HARDWARE_UPGRADES.find((u) => u.id === upgradeId);
  if (!upg) return;

  const spec = getHardwareSpec();
  if (spec[upg.part] >= upg.targetVal) {
    if (typeof showToast === "function") showToast("すでに同等以上のパーツを搭載しています");
    return;
  }
  if (spec[upg.part] < upg.reqVal) {
    if (typeof showToast === "function") showToast("⚠️ 下位グレードの増設が先に必要です");
    return;
  }

  const currentXmr = getWalletXmr();
  if (currentXmr < upg.price) {
    if (typeof showToast === "function") showToast("⚠️ XMR残高が不足しています");
    return;
  }

  spec[upg.part] = upg.targetVal;
  saveHardwareSpec(spec);
  addWalletXmr(-upg.price);

  if (typeof refreshTaskManagerApp === "function") refreshTaskManagerApp();
  refreshMarketApp();

  if (typeof showToast === "function") {
    showToast(`🖥️ ${upg.name} を換装しました！`);
  }
}

/* --- OnionMarketアプリ本体のHTML生成 --- */
function renderMarketApp() {
  if (typeof ensureLocalDownloadsLoaded === "function") ensureLocalDownloadsLoaded();
  const xmr = getWalletXmr();
  const spec = getHardwareSpec();
  const usedSsd = getUsedSsd();
  const freeSsd = getFreeSsd();
  const ssdPercent = Math.min(100, Math.round((usedSsd / spec.ssdMax) * 100));

  const downloads = VIRTUAL_NETWORK?.localhost?.fs?.children?.home?.children?.user?.children?.downloads?.children || {};
  const soldFiles = getSoldFiles();
  const leakedFiles = typeof getLeakedFiles === "function" ? getLeakedFiles() : [];

  let contentHtml = "";

  if (marketState.activeTab === "sell") {
    const contractsHtml = BLACK_MARKET_CONTRACTS.map((c) => {
      const hasFile = Boolean(downloads[c.fileName]);
      const isSold = soldFiles.includes(c.fileName);
      const isLeaked = leakedFiles.includes(c.fileName);
      const canSell = hasFile && !isSold && !isLeaked;

      let btnLabel = `未回収 (${c.fileName} をdownload)`;
      let btnClass = "btn btn-secondary market-buy-btn";
      if (isSold) {
        btnLabel = "✅ 秘匿売却済み";
      } else if (isLeaked) {
        btnLabel = "❌ Chatter公開済み（市場価値なし）";
        btnClass = "btn btn-danger market-buy-btn";
      } else if (hasFile) {
        btnLabel = `💰 秘匿のまま売却する (+${c.price} XMR)`;
        btnClass = "btn btn-primary market-buy-btn";
      }

      return `
        <article class="market-card ${isSold ? "owned" : ""}">
          <div class="market-card-top">
            <div>
              <span class="market-category">${c.rank} // 秘匿買取</span>
              <h4 class="market-tool-name">${c.title}</h4>
            </div>
            <span class="market-price">${c.price} XMR</span>
          </div>
          <p class="market-desc">
            対象ファイル: <code>${c.fileName}</code><br>
            ${c.hint}
          </p>
          <div class="market-specs">
            <button class="copy-chip ip" onclick="copyToClipboard('${c.targetIp}')" title="タップしてIPをコピー">
              📍 ${c.targetIp}
            </button>
            <span class="market-spec-pill">${hasFile ? "📁 所持中" : "🔒 未所持"}</span>
          </div>
          <button class="${btnClass}" onclick="sellSecretFile('${c.fileName}')" ${canSell ? "" : "disabled"}>
            ${btnLabel}
          </button>
        </article>
      `;
    }).join("");

    contentHtml = `
      <div class="market-section-title">💰 高値買取ターゲット（Chatterで公開せず持ち込むと超高値）</div>
      <div class="market-list">${contractsHtml}</div>
    `;
  } else if (marketState.activeTab === "tools") {
    const cardsHtml = TOOLS_DATA.map((tool) => {
      const price = getInflatedToolPrice(tool);
      const owned = hasTool(tool.id);
      const lackXmr = xmr < price;
      const lackSsd = freeSsd < tool.ssd;
      const canBuy = !owned && !lackXmr && !lackSsd;

      let btnLabel = `購入して導入 (${price} XMR)`;
      let btnClass = "btn btn-primary market-buy-btn";
      if (owned) {
        btnLabel = "✅ インストール済み";
        btnClass = "btn btn-secondary market-buy-btn";
      } else if (lackSsd) {
        btnLabel = `SSD容量不足 (要 ${tool.ssd} GB)`;
        btnClass = "btn btn-danger market-buy-btn";
      } else if (lackXmr) {
        btnLabel = `XMR不足 (${price} XMR)`;
        btnClass = "btn btn-secondary market-buy-btn";
      }

      return `
        <article class="market-card ${owned ? "owned" : ""}">
          <div class="market-card-top">
            <div>
              <span class="market-category">${tool.category}</span>
              <h4 class="market-tool-name">${tool.name}</h4>
            </div>
            <span class="market-price">${price} XMR</span>
          </div>
          <p class="market-desc">${tool.desc}</p>
          <div class="market-specs">
            <span class="market-spec-pill">💾 SSD: ${tool.ssd} GB</span>
            <span class="market-spec-pill">🧠 稼働RAM: ${tool.ram} GB</span>
            <span class="market-spec-pill cmd">💻 ${tool.unlockCmd}</span>
          </div>
          <button class="${btnClass}" onclick="buyTool('${tool.id}')" ${canBuy ? "" : "disabled"}>
            ${btnLabel}
          </button>
        </article>
      `;
    }).join("");

    contentHtml = `
      <div class="market-section-title">🧅 闇ツール一覧（導入すると /home/user/bin に配置）</div>
      <div class="market-list">${cardsHtml}</div>
    `;
  } else {
    const hwHtml = HARDWARE_UPGRADES.map((upg) => {
      const currentVal = spec[upg.part];
      const installed = currentVal >= upg.targetVal;
      const locked = currentVal < upg.reqVal;
      const lackXmr = xmr < upg.price;
      const canBuy = !installed && !locked && !lackXmr;

      let btnLabel = `購入して換装 (${upg.price} XMR)`;
      let btnClass = "btn btn-primary market-buy-btn";
      if (installed) {
        btnLabel = "✅ 搭載済み";
        btnClass = "btn btn-secondary market-buy-btn";
      } else if (locked) {
        btnLabel = "🔒 先に下位パーツの増設が必要";
        btnClass = "btn btn-secondary market-buy-btn";
      } else if (lackXmr) {
        btnLabel = `XMR不足 (${upg.price} XMR)`;
        btnClass = "btn btn-secondary market-buy-btn";
      }

      return `
        <article class="market-card ${installed ? "owned" : ""}">
          <div class="market-card-top">
            <div>
              <span class="market-category">HARDWARE UPGRADE</span>
              <h4 class="market-tool-name">${upg.name}</h4>
            </div>
            <span class="market-price">${upg.price} XMR</span>
          </div>
          <p class="market-desc">${upg.desc}</p>
          <button class="${btnClass}" onclick="buyHardwareUpgrade('${upg.id}')" ${canBuy ? "" : "disabled"}>
            ${btnLabel}
          </button>
        </article>
      `;
    }).join("");

    contentHtml = `
      <div class="market-section-title">🖥️ PCスペック増設（現在: RAM ${spec.ramMax}GB / CPU ${spec.cpuCores}Core / SSD ${spec.ssdMax}GB）</div>
      <div class="market-list">${hwHtml}</div>
    `;
  }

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

      <div style="display:flex; gap:6px; margin-bottom:12px;">
        <button class="btn ${marketState.activeTab === "sell" ? "btn-primary" : "btn-secondary"} btn-sm" style="flex:1;" onclick="switchMarketTab('sell')">
          💰 データ売却
        </button>
        <button class="btn ${marketState.activeTab === "tools" ? "btn-primary" : "btn-secondary"} btn-sm" style="flex:1;" onclick="switchMarketTab('tools')">
          🧅 ツール
        </button>
        <button class="btn ${marketState.activeTab === "hardware" ? "btn-primary" : "btn-secondary"} btn-sm" style="flex:1;" onclick="switchMarketTab('hardware')">
          🖥️ パーツ増設
        </button>
      </div>

      ${contentHtml}
    </div>
  `;
}
