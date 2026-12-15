const terminalState = {
  host: "localhost",
  cwd: "/home/user",
  proxyActive: false,
  lastClearLogAt: 0,
  isBusy: false,
  history: [],
  historyIndex: -1,
  logs: [
    { type: "system", text: "SHADOW_OS Kernel v0.1 (tty1) — Mini Linux Environment" },
    { type: "system", text: "ヒント: 'help' で使えるコマンド一覧を表示します。" }
  ]
};

/* --- HTMLエスケープ --- */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* --- コマンドが利用可能か（購入済みか）を判定 --- */
function isCommandUnlocked(cmd) {
  if (!cmd.requiresTool) return true;
  return typeof hasTool === "function" && hasTool(cmd.requiresTool);
}

/* --- 現在のプロンプト文字列を取得 --- */
function getPromptText() {
  const machine = VIRTUAL_NETWORK[terminalState.host];
  const displayPath = terminalState.cwd.startsWith(machine.home)
    ? "~" + terminalState.cwd.slice(machine.home.length)
    : terminalState.cwd;
  const symbol = terminalState.host === "localhost" ? "$" : "#";
  const proxyTag = terminalState.proxyActive ? "[PROXY] " : "";
  return `${proxyTag}${machine.user}@${machine.hostname}:${displayPath || "~"}${symbol}`;
}

/* --- パス解決（相対パス・絶対パス・..・~ に対応） --- */
function resolvePath(targetPath) {
  const machine = VIRTUAL_NETWORK[terminalState.host];
  if (!targetPath || targetPath === "~") return machine.home;

  let combined = targetPath;
  if (targetPath.startsWith("~/")) {
    combined = machine.home + targetPath.slice(1);
  } else if (!targetPath.startsWith("/")) {
    combined = (terminalState.cwd === "/" ? "" : terminalState.cwd) + "/" + targetPath;
  }

  const parts = combined.split("/");
  const stack = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return "/" + stack.join("/");
}

/* --- 指定ホスト＆絶対パスのノードを取得 --- */
function getNode(host, absPath) {
  const machine = VIRTUAL_NETWORK[host];
  if (!machine) return null;
  if (absPath === "/") return machine.fs;

  const parts = absPath.split("/").filter(Boolean);
  let current = machine.fs;
  for (const part of parts) {
    if (!current || current.type !== "dir" || !current.children[part]) {
      return null;
    }
    current = current.children[part];
  }
  return current;
}

/* --- ログ追加ヘルパー --- */
function pushTermLog(text, type = "output") {
  terminalState.logs.push({ type, text });
}

/* =========================================================
   コマンド登録辞書
   ========================================================= */
const TERMINAL_COMMANDS = {
  help: {
    usage: "help",
    desc: "使用可能なコマンドの一覧を表示",
    run() {
      const baseLines = ["=== 利用可能なコマンド ==="];
      const toolLines = [];

      for (const [, cmd] of Object.entries(TERMINAL_COMMANDS)) {
        if (cmd.hidden) continue;
        if (!isCommandUnlocked(cmd)) continue;

        if (cmd.requiresTool) {
          const running = typeof isToolRunning === "function" && isToolRunning(cmd.requiresTool);
          const statusTag = running ? "[実行中]" : "[待機中]";
          toolLines.push(`  ${cmd.usage.padEnd(22, " ")} : ${statusTag} ${cmd.desc}`);
        } else {
          baseLines.push(`  ${cmd.usage.padEnd(22, " ")} : ${cmd.desc}`);
        }
      }

      if (toolLines.length > 0) {
        baseLines.push("", "=== 導入済みプログラム (/home/user/bin) ===", ...toolLines);
      }

      pushTermLog(baseLines.join("\n"), "info");
    }
  },

  taskmanager: {
    usage: "taskmanager",
    desc: "Activity Monitor（CPU/メモリ監視・プロセス管理）を開く",
    run() {
      if (typeof openApp === "function") {
        openApp("taskmanager");
        pushTermLog("📊 Activity Monitor を起動しました。", "success");
      }
    }
  },

  top: {
    usage: "top",
    desc: "taskmanager のエイリアス",
    hidden: true,
    run() {
      TERMINAL_COMMANDS.taskmanager.run();
    }
  },

  clear: {
    usage: "clear",
    desc: "ターミナル画面のログを消去",
    run() {
      terminalState.logs = [];
    }
  },

  pwd: {
    usage: "pwd",
    desc: "現在いるディレクトリのパスを表示",
    run() {
      pushTermLog(terminalState.cwd);
    }
  },

  ls: {
    usage: "ls [パス]",
    desc: "ディレクトリ内のファイル・フォルダ一覧を表示",
    run(args) {
      if (terminalState.host === "localhost" && typeof syncInstalledToolsToFs === "function") {
        syncInstalledToolsToFs();
      }
      const targetPath = args[0] ? resolvePath(args[0]) : terminalState.cwd;
      const node = getNode(terminalState.host, targetPath);

      if (!node) {
        pushTermLog(`ls: '${args[0]}' にアクセスできません: そのようなファイルやディレクトリはありません`, "error");
        return;
      }
      if (node.type !== "dir") {
        pushTermLog(args[0]);
        return;
      }

      const entries = Object.entries(node.children);
      if (entries.length === 0) {
        pushTermLog("(空のディレクトリ)", "system");
        return;
      }

      const formatted = entries
        .map(([name, child]) => (child.type === "dir" ? `📁 ${name}/` : `📄 ${name}`))
        .join("   ");
      pushTermLog(formatted);
    }
  },

  cd: {
    usage: "cd [パス]",
    desc: "ディレクトリを移動（.. で1つ上、~ でホームへ）",
    run(args) {
      if (terminalState.host === "localhost" && typeof syncInstalledToolsToFs === "function") {
        syncInstalledToolsToFs();
      }
      const targetPath = resolvePath(args[0] || "~");
      const node = getNode(terminalState.host, targetPath);

      if (!node) {
        pushTermLog(`cd: ${args[0]}: そのようなディレクトリはありません`, "error");
        return;
      }
      if (node.type !== "dir") {
        pushTermLog(`cd: ${args[0]}: ディレクトリではありません`, "error");
        return;
      }

      terminalState.cwd = targetPath;
    }
  },

  cat: {
    usage: "cat [ファイル名]",
    desc: "ファイルの中身を表示",
    run(args) {
      if (!args[0]) {
        pushTermLog("使い方: cat [ファイル名]", "error");
        return;
      }
      if (terminalState.host === "localhost" && typeof syncInstalledToolsToFs === "function") {
        syncInstalledToolsToFs();
      }
      const targetPath = resolvePath(args[0]);
      const node = getNode(terminalState.host, targetPath);

      if (!node) {
        pushTermLog(`cat: ${args[0]}: そのようなファイルはありません`, "error");
        return;
      }
      if (node.type === "dir") {
        pushTermLog(`cat: ${args[0]}: ディレクトリです`, "error");
        return;
      }

      if (typeof boostProcessLoad === "function") {
        boostProcessLoad("terminal", 8, 0.1, 1500);
      }
      pushTermLog(node.content);
    }
  },

  scan: {
    usage: "scan [IP]",
    desc: "指定したIPアドレスのサーバーをスキャン",
    run(args) {
      const ip = args[0];
      if (!ip) {
        pushTermLog("使い方: scan [IPアドレス]  (例: scan 192.168.44.10)", "error");
        return;
      }
      if (ip === "localhost" || ip === "127.0.0.1") {
        pushTermLog("ローカルホスト (shadow-os) は自身の端末です。", "info");
        return;
      }

      if (typeof boostProcessLoad === "function") {
        boostProcessLoad("terminal", 22, 0.2, 2500);
      }

      const target = VIRTUAL_NETWORK[ip];
      if (!target) {
        pushTermLog(`Scanning ${ip}...\n応答がありません。ホストが見つかりませんでした。`, "error");
        return;
      }

      const lockStatus = target.locked
        ? (target.requiredHash
            ? "🔒 LOCKED（認証ハッシュが必要: crack [IP] [ハッシュ]）"
            : "🔒 LOCKED（crack で突破可能）")
        : "🔓 UNLOCKED（connect で接続可能）";
      const report = [
        `=== SCAN RESULT: ${ip} ===`,
        `ホスト名   : ${target.hostname}`,
        `概要       : ${target.desc}`,
        `開放ポート : ${target.ports.join(", ")}`,
        `防御強度   : ${target.security}`,
        `状態       : ${lockStatus}`
      ].join("\n");
      pushTermLog(report, "success");
    }
  },

  crack: {
    usage: "crack [IP] [ハッシュ]",
    desc: "サーバーのセキュリティを突破（上位サーバーは認証ハッシュが必要）",
    run(args) {
      const ip = args[0];
      const inputHash = (args[1] || "").trim();
      if (!ip) {
        pushTermLog("使い方: crack [IPアドレス] [認証ハッシュ(必要時)]", "error");
        return;
      }
      const target = VIRTUAL_NETWORK[ip];
      if (!target || ip === "localhost") {
        pushTermLog(`crack: ${ip} は有効なターゲットではありません。`, "error");
        return;
      }
      if (!target.locked) {
        pushTermLog(`${ip} はすでにロック解除されています。'connect ${ip}' で接続できます。`, "info");
        return;
      }

      if (target.requiredHash) {
        if (!inputHash) {
          pushTermLog(
            `🔒 アクセス拒否: ${ip} は認証ハッシュによる保護がかかっています。\n関連データに記載された [認証ハッシュ] を確認し、\n'crack ${ip} [認証ハッシュ]' で実行してください。`,
            "error"
          );
          return;
        }
        if (inputHash.toUpperCase() !== target.requiredHash.toUpperCase()) {
          if (typeof addTrace === "function") addTrace(6);
          pushTermLog(
            `❌ 認証ハッシュが一致しません！(TRACE +6%)\n正しい [認証ハッシュ] を入力してください。`,
            "error"
          );
          return;
        }
      }

      target.locked = false;

      if (typeof boostProcessLoad === "function") {
        boostProcessLoad("terminal", 42, 0.6, 3500);
      }

      const traceGain = terminalState.proxyActive ? 4 : 10;
      if (typeof addTrace === "function") {
        addTrace(traceGain);
      }

      const log = [
        `[${ip}] 脆弱性 (${target.security}) を攻撃中...`,
        target.requiredHash ? `🔑 認証ハッシュ照合成功！` : null,
        `認証バイパスに成功！ ${target.user} 権限を取得しました。(TRACE +${traceGain}%)`,
        `→ 'connect ${ip}' でサーバーに侵入できます。`
      ].filter(Boolean).join("\n");
      pushTermLog(log, "success");
    }
  },

  connect: {
    usage: "connect [IP]",
    desc: "ロック解除済みのサーバーに侵入",
    run(args) {
      const ip = args[0];
      if (!ip) {
        pushTermLog("使い方: connect [IPアドレス]", "error");
        return;
      }
      if (ip === "localhost") {
        terminalState.host = "localhost";
        terminalState.cwd = VIRTUAL_NETWORK.localhost.home;
        pushTermLog("ローカルPC (shadow-os) に戻りました。", "info");
        return;
      }

      const target = VIRTUAL_NETWORK[ip];
      if (!target) {
        pushTermLog(`connect: ${ip} に接続できませんでした。`, "error");
        return;
      }
      if (target.locked) {
        pushTermLog(`接続拒否: ${ip} はロックされています。先に 'crack ${ip}' を実行してください。`, "error");
        return;
      }

      terminalState.host = ip;
      terminalState.cwd = target.home;
      if (typeof boostProcessLoad === "function") {
        boostProcessLoad("terminal", 16, 0.3, 2500);
      }

      const proxyNote = terminalState.proxyActive
        ? "🛡️ GhostProxy 有効中（逆探知速度を軽減しています）"
        : "⚠️ 警告: 接続中は逆探知 (TRACE) が上昇します！長居は危険です。";
      pushTermLog(
        `✅ ${ip} (${target.hostname}) に侵入しました。\n${proxyNote}\n'clearlog' で痕跡を消去、'exit' で切断できます。`,
        "success"
      );
    }
  },

  download: {
    usage: "download [ファイル名]",
    desc: "接続中サーバーのファイルを自分のPCへ回収",
    run(args) {
      if (terminalState.host === "localhost") {
        pushTermLog("現在は自分のPC上にいます。ターゲットサーバーに接続してから実行してください。", "error");
        return;
      }
      if (!args[0]) {
        pushTermLog("使い方: download [ファイル名]", "error");
        return;
      }

      const targetPath = resolvePath(args[0]);
      const node = getNode(terminalState.host, targetPath);
      if (!node || node.type !== "file") {
        pushTermLog(`download: '${args[0]}' が見つからないか、ファイルではありません。`, "error");
        return;
      }

      if (typeof ensureLocalDownloadsLoaded === "function") {
        ensureLocalDownloadsLoaded();
      }

      const fileName = targetPath.split("/").pop();
      const localDownloads = getNode("localhost", "/home/user/downloads");
      localDownloads.children[fileName] = {
        type: "file",
        content: node.content
      };

      if (typeof saveLocalDownloadsToStorage === "function") {
        saveLocalDownloadsToStorage();
      }

      if (typeof boostProcessLoad === "function") {
        boostProcessLoad("terminal", 18, 0.3, 2500);
      }

      pushTermLog(`⬇️ '${fileName}' をローカルの /home/user/downloads/ に回収しました！`, "success");
      if (typeof refreshFilesApp === "function") refreshFilesApp();
      if (typeof refreshMarketApp === "function") refreshMarketApp();
      if (typeof showToast === "function") {
        showToast(`📁 ${fileName} をダウンロードしました`);
      }
    }
  },

  clearlog: {
    usage: "clearlog",
    desc: "アクセスログを消去して逆探知 (TRACE) を15%軽減（CT: 20秒）",
    run() {
      if (typeof traceState === "undefined" || traceState.level <= 0) {
        pushTermLog("消去すべきアクセス痕跡はありません (TRACE 0%)。", "info");
        return;
      }

      const now = Date.now();
      const cooldownMs = 20000;
      const elapsed = now - terminalState.lastClearLogAt;
      if (elapsed < cooldownMs) {
        const remainSec = Math.ceil((cooldownMs - elapsed) / 1000);
        pushTermLog(`clearlog: ログ監視プロセスがロック中です（あと ${remainSec} 秒待機）`, "error");
        return;
      }

      terminalState.lastClearLogAt = now;
      if (typeof reduceTrace === "function") {
        reduceTrace(15);
      }
      if (typeof boostProcessLoad === "function") {
        boostProcessLoad("terminal", 24, 0.3, 2000);
      }
      pushTermLog("🧹 アクセスログを改ざん・消去しました。(TRACE -15% / 次回使用まで 20秒)", "success");
    }
  },

  exit: {
    usage: "exit",
    desc: "リモートサーバーから切断して自分のPCに戻る",
    run() {
      if (terminalState.host === "localhost") {
        pushTermLog("すでにローカルPC (shadow-os) 上にいます。", "info");
        return;
      }
      const prevHost = terminalState.host;
      terminalState.host = "localhost";
      terminalState.cwd = VIRTUAL_NETWORK.localhost.home;
      pushTermLog(`${prevHost} から切断しました。ローカル環境に戻ります（TRACE 冷却中...）。`, "info");
    }
  },

  /* --- 導入済みツールコマンド --- */
  deepscan: {
    usage: "deepscan [IP]",
    desc: "[PortScanner Pro] サーバーの内部構成・脆弱性詳細を解析",
    requiresTool: "scanner_pro",
    run(args) {
      const ip = args[0];
      if (!ip) {
        pushTermLog("使い方: deepscan [IPアドレス]", "error");
        return;
      }
      if (ip === "localhost" || ip === "127.0.0.1") {
        pushTermLog("ローカルホストは詳細解析の対象外です。", "info");
        return;
      }

      if (typeof boostProcessLoad === "function") {
        boostProcessLoad("scanner_pro", 35, 0.5, 3000);
      }

      const target = VIRTUAL_NETWORK[ip];
      if (!target) {
        pushTermLog(`DeepScanning ${ip}...\n応答なし。対象ホストが見つかりません。`, "error");
        return;
      }

      const topDirs = Object.keys(target.fs?.children || {}).map((d) => `/${d}`).join(", ") || "なし";
      const report = [
        `=== DEEP SCAN REPORT: ${ip} ===`,
        `ホスト名     : ${target.hostname} (user: ${target.user})`,
        `開放ポート   : ${target.ports.join(", ")}`,
        `防御プロトコル: ${target.security}`,
        `検出ルート階層: ${topDirs}`,
        `認証状態     : ${target.locked ? "🔒 LOCKED（crackで突破可能）" : "🔓 UNLOCKED"}`
      ].join("\n");
      pushTermLog(report, "success");
    }
  },

  proxy: {
    usage: "proxy [on|off]",
    desc: "[GhostProxy] 偽装中継プロキシのON/OFF切替",
    requiresTool: "ghost_proxy",
    run(args) {
      const mode = (args[0] || "").toLowerCase();
      if (mode === "on") {
        terminalState.proxyActive = true;
        if (typeof boostProcessLoad === "function") {
          boostProcessLoad("ghost_proxy", 20, 0.3, 2500);
        }
        pushTermLog("🛡️ GhostProxy を有効化しました（経由: Tokyo → Zurich → Reykjavik）。\n逆探知 (TRACE) の上昇速度を大幅に抑えます。", "success");
      } else if (mode === "off") {
        terminalState.proxyActive = false;
        pushTermLog("GhostProxy を停止しました。直接接続モードに戻ります。", "info");
      } else {
        const status = terminalState.proxyActive ? "ON (多段中継中)" : "OFF (直接接続)";
        pushTermLog(`GhostProxy 現在の状態: ${status}\n使い方: proxy on / proxy off`, "info");
      }
    }
  }
};

/* --- 実際のコマンド振り分け処理 --- */
function runParsedCommand(trimmed) {
  const parts = trimmed.split(/\s+/);
  const cmdName = parts[0].toLowerCase();
  const args = parts.slice(1);

  const command = TERMINAL_COMMANDS[cmdName];
  if (command) {
    if (!isCommandUnlocked(command)) {
      pushTermLog(`${cmdName}: コマンドが見つかりません ('help' で一覧を確認)`, "error");
    } else if (
      command.requiresTool &&
      typeof isToolRunning === "function" &&
      !isToolRunning(command.requiresTool)
    ) {
      const booted = typeof startToolProcess === "function" && startToolProcess(command.requiresTool, true);
      if (booted) {
        pushTermLog(`[SYSTEM] ${cmdName}.bin プロセスを起動しました。`, "system");
        command.run(args);
      } else {
        pushTermLog(
          `⚠️ ${cmdName}: メモリ不足のためプロセスを起動できません。\n'taskmanager' を実行して不要なプロセスを終了してください。`,
          "error"
        );
      }
    } else {
      command.run(args);
    }
  } else {
    pushTermLog(`${cmdName}: コマンドが見つかりません ('help' で一覧を確認)`, "error");
  }
}

/* --- コマンド実行処理（スワップ遅延対応） --- */
function executeTerminalCommand(rawInput) {
  if (typeof traceState !== "undefined" && traceState.isGameOver) return;
  if (terminalState.isBusy) return;

  const trimmed = rawInput.trim();
  const isRemote = terminalState.host !== "localhost";
  const prompt = getPromptText();

  pushTermLog(`${prompt} ${trimmed}`, isRemote ? "cmd-remote" : "cmd-local");

  if (!trimmed) {
    updateTerminalView();
    return;
  }

  terminalState.history.push(trimmed);
  terminalState.historyIndex = terminalState.history.length;

  const lagMs = typeof getSystemLagMs === "function" ? getSystemLagMs() : 0;
  if (lagMs > 0) {
    terminalState.isBusy = true;
    pushTermLog(`[SWAP] メモリ不足により処理が遅延しています... (${(lagMs / 1000).toFixed(1)}s)`, "system");
    updateTerminalView();

    setTimeout(() => {
      terminalState.isBusy = false;
      if (typeof traceState !== "undefined" && traceState.isGameOver) return;
      runParsedCommand(trimmed);
      updateTerminalView();
    }, lagMs);
    return;
  }

  runParsedCommand(trimmed);
  updateTerminalView();
}

/* --- ターミナル画面の描画更新 --- */
function updateTerminalView() {
  const outputEl = document.getElementById("terminal-output");
  const promptEl = document.getElementById("terminal-prompt");
  if (!outputEl || !promptEl) return;

  outputEl.innerHTML = terminalState.logs
    .map((item) => `<div class="term-line term-${item.type}">${escapeHtml(item.text)}</div>`)
    .join("");

  const isRemote = terminalState.host !== "localhost";
  promptEl.textContent = getPromptText();
  promptEl.className = isRemote ? "term-prompt remote" : "term-prompt local";

  const scrollArea = document.getElementById("terminal-screen");
  if (scrollArea) {
    scrollArea.scrollTop = scrollArea.scrollHeight;
  }
}

/* --- Terminalアプリ本体のHTML生成 --- */
function renderTerminalApp() {
  const isRemote = terminalState.host !== "localhost";
  return `
    <div id="terminal-screen" class="terminal-screen">
      <div id="terminal-output" class="terminal-output"></div>
      <form id="terminal-form" class="terminal-input-row" autocomplete="off">
        <span id="terminal-prompt" class="term-prompt ${isRemote ? "remote" : "local"}">${escapeHtml(getPromptText())}</span>
        <input
          type="text"
          id="terminal-input"
          class="terminal-input"
          placeholder="コマンドを入力 (例: help)"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
        />
        <button type="submit" class="term-enter-btn" aria-label="実行">⏎</button>
      </form>
    </div>
  `;
}

/* --- 入力・履歴イベントの紐付け --- */
function initTerminalEvents() {
  updateTerminalView();

  const form = document.getElementById("terminal-form");
  const input = document.getElementById("terminal-input");
  const screen = document.getElementById("terminal-screen");
  if (!form || !input) return;

  form.onsubmit = (e) => {
    e.preventDefault();
    executeTerminalCommand(input.value);
    input.value = "";
    input.focus();
  };

  input.onkeydown = (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (terminalState.history.length > 0 && terminalState.historyIndex > 0) {
        terminalState.historyIndex -= 1;
        input.value = terminalState.history[terminalState.historyIndex];
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (terminalState.historyIndex < terminalState.history.length - 1) {
        terminalState.historyIndex += 1;
        input.value = terminalState.history[terminalState.historyIndex];
      } else {
        terminalState.historyIndex = terminalState.history.length;
        input.value = "";
      }
    }
  };

  if (screen) {
    screen.onclick = (e) => {
      if (window.getSelection().toString()) return;
      if (e.target.id === "terminal-screen" || e.target.id === "terminal-output") {
        input.focus();
      }
    };
  }

  setTimeout(() => input.focus(), 50);
}
