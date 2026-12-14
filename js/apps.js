let currentSnsTab = "dm"; // 最初はDMタブを開く

function switchSnsTab(tab) {
  currentSnsTab = tab;
  openApp("sns");
}

function renderSnsApp() {
  const q = SCENARIOS_DATA[0];
  let content = `
    <div class="tabs">
      <button class="tab-btn ${currentSnsTab === 'timeline' ? 'active' : ''}" onclick="switchSnsTab('timeline')">🏠 タイムライン</button>
      <button class="tab-btn ${currentSnsTab === 'dm' ? 'active' : ''}" onclick="switchSnsTab('dm')">✉️ DM (1件の依頼)</button>
    </div>
  `;

  if (currentSnsTab === "timeline") {
    content += TIMELINE_POSTS.map(p => `
      <div class="card">
        <span class="post-user">${p.user}</span> <span class="post-handle">${p.handle}</span>
        <p style="margin-top:6px;">${p.text}</p>
      </div>
    `).join("");
  } else {
    content += `
      <div class="card">
        <span class="post-user">${q.clientName}</span> <span class="post-handle">${q.clientHandle}</span>
        <p style="margin-top:8px;">${q.dmText}</p>
    `;

    if (!q.hacked) {
      content += `<p style="margin-top:8px; color:#8b949e;">状態: まだデータを奪取していません</p>`;
    } else if (!q.resolved) {
      content += `
        <div class="leak-box">
          <strong>📁 入手済みデータ: ${q.secretFile}</strong><br>
          <small>この機密データをどう扱いますか？</small><br>
          <button class="action" onclick="resolveQuest('deliver')">依頼人に売る (+${q.reward} XMR)</button>
          <button class="danger" onclick="resolveQuest('leak')">SNSにリークする (世論 +50 / 報酬なし)</button>
        </div>
      `;
    } else {
      content += `<p style="margin-top:8px; color:#3fb950;">✅ この案件は処理完了しました。</p>`;
    }
    content += `</div>`;
  }
  return content;
}

function resolveQuest(choice) {
  const q = SCENARIOS_DATA[0];
  if (q.resolved) return;
  q.resolved = true;

  if (choice === "deliver") {
    gameState.coin += q.reward;
    TIMELINE_POSTS.unshift({
      user: "Kuroda_Dev",
      handle: "@kuroda_lab",
      text: "ふう、システムのメンテナンス完了。秘密は守り切ったぞ。"
    });
  } else if (choice === "leak") {
    gameState.buzz += 50;
    TIMELINE_POSTS.unshift({
      user: "SHADOW_LEAKS (あなた)",
      handle: "@anonymous_00",
      text: q.leakPostText
    });
    currentSnsTab = "timeline"; // リークしたら自動でタイムラインへ移動
  }
  updateStatusUI();
  openApp("sns");
}

function renderDarkWebApp() {
  return TOOLS_DATA.map(tool => {
    const owned = gameState.ownedTools.includes(tool.id);
    const canBuy = !owned && gameState.coin >= tool.price && (gameState.usedRam + tool.ram <= gameState.maxRam);
    return `
      <div class="card">
        <strong>${tool.name}</strong> (${tool.price} XMR / RAM: ${tool.ram}GB)<br>
        <small>${tool.desc}</small><br>
        <button class="action" onclick="buyTool('${tool.id}')" ${canBuy ? "" : "disabled"}>
          ${owned ? "インストール済" : "購入してインストール"}
        </button>
      </div>
    `;
  }).join("");
}

function renderTerminalApp() {
  setTimeout(() => {
    const input = document.getElementById("term-input");
    if (input) {
      input.focus();
      input.onkeydown = (e) => {
        if (e.key === "Enter") {
          handleCommand(input.value.trim());
          input.value = "";
        }
      };
    }
  }, 50);

  return `
    <div id="term-log">${gameState.termLogs.join("<br>")}</div>
    <input id="term-input" placeholder="コマンド入力 (例: help / scan 192.168.44.10)" />
  `;
}

function handleCommand(cmd) {
  if (!cmd) return;
  gameState.termLogs.push(`<span style="color:#58a6ff;">&gt; ${cmd}</span>`);

  const q = SCENARIOS_DATA[0];
  if (cmd === "help") {
    gameState.termLogs.push("使用可能コマンド: help, tools, scan [IP]");
  } else if (cmd === "tools") {
    gameState.termLogs.push("導入済みツール: " + (gameState.ownedTools.join(", ") || "なし"));
  } else if (cmd === `scan ${q.targetIp}`) {
    if (!gameState.ownedTools.includes("scanner_v1")) {
      gameState.termLogs.push("<span style='color:#f85149;'>[ERROR] PortScanner v1.0 が必要です。OnionMarketで購入してください。</span>");
    } else if (!q.hacked) {
      q.hacked = true;
      gameState.termLogs.push(`<span style='color:#3fb950;'>[SUCCESS] 機密ファイル「${q.secretFile}」を奪取しました！Chatter(SNS)のDMから処遇を決めてください。</span>`);
    } else {
      gameState.termLogs.push("このターゲットからはすでにデータを奪取済みです。");
    }
  } else {
    gameState.termLogs.push("不明なコマンドです。`help` と入力してください。");
  }
  openApp("terminal");
}
