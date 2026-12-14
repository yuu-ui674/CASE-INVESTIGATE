const DOWNLOADS_STORAGE_KEY = "shadow_os_downloads";
let downloadsHydrated = false;

const filesState = {
  cwd: "/home/user/downloads",
  selectedPath: null,
  history: ["/home/user/downloads"],
  historyIndex: 0
};

/* --- 安全なHTMLエスケープ --- */
function escapeFilesHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* --- /home/user/downloads の保存＆復元（リロード消滅防止） --- */
function saveLocalDownloadsToStorage() {
  if (typeof getNode !== "function") return;
  const dlNode = getNode("localhost", "/home/user/downloads");
  if (!dlNode || dlNode.type !== "dir") return;

  try {
    localStorage.setItem(DOWNLOADS_STORAGE_KEY, JSON.stringify(dlNode.children));
  } catch (e) {
    // ストレージ容量超過時は無視
  }
}

function ensureLocalDownloadsLoaded() {
  if (downloadsHydrated) return;
  if (typeof getNode !== "function") return;

  const dlNode = getNode("localhost", "/home/user/downloads");
  if (!dlNode || dlNode.type !== "dir") return;

  downloadsHydrated = true;
  try {
    const saved = localStorage.getItem(DOWNLOADS_STORAGE_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved);
    if (parsed && typeof parsed === "object") {
      for (const [name, node] of Object.entries(parsed)) {
        if (node && node.type === "file") {
          dlNode.children[name] = node;
        }
      }
    }
  } catch (e) {
    // 破損データ時は無視
  }
}

/* --- 購入済みツールを /home/user/bin に同期 --- */
function syncInstalledToolsToFs() {
  ensureLocalDownloadsLoaded();
  if (typeof getNode !== "function" || typeof getOwnedTools !== "function") return;
  const userHome = getNode("localhost", "/home/user");
  if (!userHome || userHome.type !== "dir") return;

  if (!userHome.children.bin) {
    userHome.children.bin = { type: "dir", children: {} };
  }

  const binDir = userHome.children.bin;
  const ownedIds = getOwnedTools();
  const allTools = typeof TOOLS_DATA !== "undefined" ? TOOLS_DATA : [];

  // 未所持のツールファイルを掃除
  for (const [name, child] of Object.entries(binDir.children)) {
    if (child.toolId && !ownedIds.includes(child.toolId)) {
      delete binDir.children[name];
    }
  }

  // 所持ツールを .bin 実行ファイルとして配置
  ownedIds.forEach((toolId) => {
    const tool = allTools.find((t) => t.id === toolId);
    if (!tool) return;
    const fileName = `${tool.unlockCmd}.bin`;
    binDir.children[fileName] = {
      type: "file",
      isExecutable: true,
      toolId: tool.id,
      content: [
        `=== EXECUTABLE BINARY: ${fileName} ===`,
        `プログラム名 : ${tool.name}`,
        `コマンド     : ${tool.unlockCmd}`,
        `使用ストレージ: ${tool.ssd} GB`,
        `必要メモリ   : ${tool.ram} GB`,
        `概要         : ${tool.desc}`
      ].join("\n")
    };
  });
}

/* --- 親ディレクトリパスを取得 --- */
function getParentPath(absPath) {
  if (!absPath || absPath === "/") return "/";
  const parts = absPath.split("/").filter(Boolean);
  parts.pop();
  return "/" + parts.join("/");
}

/* --- パス文字列をパンくず表示用に変換 --- */
function formatAddressBar(absPath) {
  if (absPath === "/") return "💻 PC (/)";
  const parts = absPath.split("/").filter(Boolean);
  return "💻 PC  >  " + parts.join("  >  ");
}

/* --- 指定ディレクトリへ移動 --- */
function navigateFiles(targetPath, pushHistory = true) {
  syncInstalledToolsToFs();
  const node = getNode("localhost", targetPath);
  if (!node || node.type !== "dir") return;

  if (pushHistory && filesState.cwd !== targetPath) {
    filesState.history = filesState.history.slice(0, filesState.historyIndex + 1);
    filesState.history.push(targetPath);
    filesState.historyIndex = filesState.history.length - 1;
  }

  filesState.cwd = targetPath;
  filesState.selectedPath = null;
  refreshFilesApp();
}

/* --- 戻る（←）ボタン --- */
function filesGoBack() {
  if (filesState.historyIndex <= 0) return;
  filesState.historyIndex -= 1;
  navigateFiles(filesState.history[filesState.historyIndex], false);
}

/* --- 1つ上の階層へ（↑）ボタン --- */
function filesGoUp() {
  if (filesState.cwd === "/") return;
  navigateFiles(getParentPath(filesState.cwd), true);
}

/* --- ファイルを選択してプレビュー表示 --- */
function selectFileItem(encodedPath) {
  syncInstalledToolsToFs();
  const absPath = decodeURIComponent(encodedPath);
  const node = getNode("localhost", absPath);
  if (!node) return;

  if (node.type === "dir") {
    navigateFiles(absPath, true);
    return;
  }

  filesState.selectedPath = absPath;
  refreshFilesApp();
}

/* --- 選択中のファイルを削除（Terminalのlocalhostと同期） --- */
function deleteSelectedFile() {
  if (!filesState.selectedPath) return;

  const selectedNode = getNode("localhost", filesState.selectedPath);
  if (selectedNode && selectedNode.isExecutable) {
    if (typeof showToast === "function") {
      showToast("⚠️ インストール済みプログラムは削除できません");
    }
    return;
  }

  const fileName = filesState.selectedPath.split("/").pop();
  if (!confirm(`「${fileName}」を完全に削除しますか？`)) return;

  const parentPath = getParentPath(filesState.selectedPath);
  const parentNode = getNode("localhost", parentPath);
  if (parentNode && parentNode.type === "dir" && parentNode.children[fileName]) {
    delete parentNode.children[fileName];
    if (parentPath === "/home/user/downloads") {
      saveLocalDownloadsToStorage();
    }
    filesState.selectedPath = null;
    refreshFilesApp();

    if (typeof showToast === "function") {
      showToast(`🗑️ ${fileName} を削除しました`);
    }
  }
}

/* --- Downloads内のファイル名一覧を取得（DM・ポスト添付機能でも利用） --- */
function getDownloadedFileNames() {
  ensureLocalDownloadsLoaded();
  const dlNode = getNode("localhost", "/home/user/downloads");
  if (!dlNode || dlNode.type !== "dir") return [];
  return Object.entries(dlNode.children)
    .filter(([, child]) => child.type === "file")
    .map(([name]) => name);
}

/* --- Filesアプリが開いていれば中身を再描画 --- */
function refreshFilesApp() {
  syncInstalledToolsToFs();
  if (typeof openWindows === "undefined" || !openWindows.files) return;
  const body = openWindows.files.querySelector(".window-body");
  if (body) {
    body.innerHTML = renderFilesApp();
  }
}

/* --- Filesアプリ本体のHTML生成 --- */
function renderFilesApp() {
  syncInstalledToolsToFs();

  const currentNode = getNode("localhost", filesState.cwd);
  const entries = currentNode && currentNode.type === "dir"
    ? Object.entries(currentNode.children).sort((a, b) => {
        if (a[1].type !== b[1].type) return a[1].type === "dir" ? -1 : 1;
        return a[0].localeCompare(b[0]);
      })
    : [];

  const canBack = filesState.historyIndex > 0;
  const canUp = filesState.cwd !== "/";

  const quickLinks = [
    { label: "📥 Downloads", path: "/home/user/downloads" },
    { label: "⚙️ Tools (bin)", path: "/home/user/bin" },
    { label: "📝 Notes", path: "/home/user/notes" },
    { label: "🏠 Home", path: "/home/user" },
    { label: "💻 PC (/)", path: "/" }
  ];

  const sidebarHtml = quickLinks
    .map((item) => {
      const activeClass = filesState.cwd === item.path ? "active" : "";
      return `
        <button class="files-nav-item ${activeClass}" onclick="navigateFiles('${item.path}')">
          ${item.label}
        </button>
      `;
    })
    .join("");

  const listHtml = entries.length === 0
    ? `<div class="files-empty">このフォルダーは空です。</div>`
    : entries
        .map(([name, child]) => {
          const itemPath = (filesState.cwd === "/" ? "" : filesState.cwd) + "/" + name;
          const encoded = encodeURIComponent(itemPath);
          const isSelected = filesState.selectedPath === itemPath ? "selected" : "";

          let icon = "📄";
          let typeLabel = "ファイル";
          if (child.type === "dir") {
            icon = "📁";
            typeLabel = "ファイル フォルダー";
          } else if (child.isExecutable) {
            const running = typeof isToolRunning === "function" && isToolRunning(child.toolId);
            icon = "⚙️";
            typeLabel = running ? "プログラム (実行中)" : "プログラム (停止中)";
          }

          return `
            <div class="files-row ${isSelected}" onclick="selectFileItem('${encoded}')">
              <span class="files-col-name">${icon} ${escapeFilesHtml(name)}</span>
              <span class="files-col-type">${typeLabel}</span>
            </div>
          `;
        })
        .join("");

  let previewHtml = `
    <div class="files-preview-empty">
      ファイルを選択するとここに中身が表示されます。
    </div>
  `;

  if (filesState.selectedPath) {
    const selectedNode = getNode("localhost", filesState.selectedPath);
    if (selectedNode && selectedNode.type === "file") {
      const fileName = filesState.selectedPath.split("/").pop();

      if (selectedNode.isExecutable && selectedNode.toolId) {
        const running = typeof isToolRunning === "function" && isToolRunning(selectedNode.toolId);
        const statusBadge = running ? "🟢 実行中" : "⚪ 停止中";
        const actionBtn = running
          ? `<button class="btn btn-danger btn-sm" onclick="stopToolProcess('${selectedNode.toolId}')">⏹️ 停止</button>`
          : `<button class="btn btn-primary btn-sm" onclick="startToolProcess('${selectedNode.toolId}')">▶️ 起動</button>`;

        previewHtml = `
          <div class="files-preview-header">
            <span class="files-preview-title">⚙️ ${escapeFilesHtml(fileName)} (${statusBadge})</span>
            ${actionBtn}
          </div>
          <pre class="files-preview-content">${escapeFilesHtml(selectedNode.content)}</pre>
        `;
      } else {
        previewHtml = `
          <div class="files-preview-header">
            <span class="files-preview-title">📄 ${escapeFilesHtml(fileName)}</span>
            <button class="btn btn-danger btn-sm" onclick="deleteSelectedFile()">🗑️ 削除</button>
          </div>
          <pre class="files-preview-content">${escapeFilesHtml(selectedNode.content)}</pre>
        `;
      }
    }
  }

  return `
    <div class="files-app">
      <!-- 上部ツールバー＆アドレスバー -->
      <div class="files-toolbar">
        <div class="files-nav-btns">
          <button class="files-tool-btn" onclick="filesGoBack()" ${canBack ? "" : "disabled"} title="戻る">←</button>
          <button class="files-tool-btn" onclick="filesGoUp()" ${canUp ? "" : "disabled"} title="1つ上の階層へ">↑</button>
          <button class="files-tool-btn" onclick="refreshFilesApp()" title="更新">↻</button>
        </div>
        <div class="files-address-bar">${escapeFilesHtml(formatAddressBar(filesState.cwd))}</div>
      </div>

      <!-- メイン領域 -->
      <div class="files-workspace">
        <!-- 左ペイン：クイックアクセス -->
        <aside class="files-sidebar">
          <div class="files-sidebar-title">クイック アクセス</div>
          ${sidebarHtml}
        </aside>

        <!-- 中央ペイン：ファイル一覧 -->
        <div class="files-main">
          <div class="files-list-header">
            <span class="files-col-name">名前</span>
            <span class="files-col-type">種類</span>
          </div>
          <div class="files-list-body">
            ${listHtml}
          </div>

          <!-- 下部プレビューペイン -->
          <div class="files-preview">
            ${previewHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

// スクリプト読込時に即座に復元を試みる
ensureLocalDownloadsLoaded();
