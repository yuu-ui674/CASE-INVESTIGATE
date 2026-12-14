function renderMailApp() {
  const q = SCENARIOS_DATA[0];
  return `
    <div class="card">
      <strong>From:</strong> ${q.sender}<br>
      <strong>件名:</strong> ${q.subject}
      <p style="margin-top:8px;">${q.body}</p>
      <p style="margin-top:8px; color:#58a6ff;">
        状態: ${q.completed ? "✅ 依頼完了（報酬受取済）" : "🕵️ 調査中"}
      </p>
    </div>
  `;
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
    } else if (!q.completed) {
      q.completed = true;
      gameState.coin += q.reward;
      gameState.termLogs.push(`<span style='color:#3fb950;'>[SUCCESS] 機密ファイル「${q.secretFile}」を発見！報酬 +${q.reward} XMR を獲得しました。</span>`);
      updateStatusUI();
    } else {
      gameState.termLogs.push("このターゲットはすでに調査完了しています。");
    }
  } else {
    gameState.termLogs.push("不明なコマンドです。`help` と入力してください。");
  }
  openApp("terminal");
}
