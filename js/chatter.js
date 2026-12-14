const CHATTER_STORAGE_KEYS = {
  COMPLETED_QUESTS: "shadow_os_completed_quests"
};

const chatterState = {
  activeTab: "timeline", // "timeline" | "dm"
  posts: [],
  initialized: false,
  attachPickerOpen: false
};

/* --- 完了済み依頼の保存・取得（XMR無限増殖防止） --- */
function getCompletedQuestIds() {
  try {
    const saved = localStorage.getItem(CHATTER_STORAGE_KEYS.COMPLETED_QUESTS);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function markQuestCompleted(questId) {
  const completed = getCompletedQuestIds();
  if (!completed.includes(questId)) {
    completed.push(questId);
    localStorage.setItem(CHATTER_STORAGE_KEYS.COMPLETED_QUESTS, JSON.stringify(completed));
  }
}

function syncCompletedQuests() {
  const completed = getCompletedQuestIds();
  DM_REQUESTS.forEach((dm) => {
    if (completed.includes(dm.id)) {
      dm.status = "completed";
      dm.unread = false;
    }
  });
}

/* --- HTMLエスケープ --- */
function escapeChatterHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* --- 辞書からランダムな投稿を1件生成 --- */
function generateRandomPost() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const user = pick(SNS_DICTIONARY.users);
  const company = pick(SNS_DICTIONARY.companies);
  const event = pick(SNS_DICTIONARY.events);
  const reaction = pick(SNS_DICTIONARY.reactions);
  const tag = pick(SNS_DICTIONARY.tags);
  let text = pick(SNS_DICTIONARY.templates);

  text = text
    .replace("{company}", company)
    .replace("{event}", event)
    .replace("{reaction}", reaction)
    .replace("{tag}", tag);

  return {
    id: "rand_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    user: user.name,
    handle: user.handle,
    verified: user.verified,
    time: "たった今",
    text: text
  };
}

/* --- 初回起動時にタイムラインと依頼状態を構築 --- */
function initChatterIfNeeded() {
  syncCompletedQuests();
  if (chatterState.initialized) return;
  chatterState.initialized = true;

  const randoms = [
    generateRandomPost(),
    generateRandomPost(),
    generateRandomPost(),
    generateRandomPost()
  ];
  chatterState.posts = [
    randoms[0],
    INITIAL_STORY_POSTS[0],
    randoms[1],
    INITIAL_STORY_POSTS[1],
    randoms[2],
    randoms[3]
  ];
}

/* --- タイムライン更新ボタン --- */
function refreshTimeline() {
  const newPosts = [generateRandomPost(), generateRandomPost()];
  chatterState.posts = [...newPosts, ...chatterState.posts].slice(0, 25);
  openApp("sns");
  if (typeof boostProcessLoad === "function") {
    boostProcessLoad("sns", 24, 0.4, 2600);
  }
  showToast("新着ポストを2件読み込みました");
}

/* --- タブ切り替え --- */
function switchChatterTab(tab) {
  chatterState.activeTab = tab;
  chatterState.attachPickerOpen = false;
  if (tab === "dm") {
    DM_REQUESTS.forEach(dm => dm.unread = false);
  }
  openApp("sns");
  if (typeof boostProcessLoad === "function") {
    boostProcessLoad("sns", 10, 0.1, 1400);
  }
}

/* --- テキスト内のIPアドレスや@IDをタップコピー可能に変換 --- */
function formatPostText(text) {
  let formatted = text.replace(
    /\b(\d{1,3}(?:\.\d{1,3}){3})\b/g,
    `<button class="copy-chip ip" onclick="copyToClipboard('$1')" title="タップしてIPをコピー">📍 $1</button>`
  );
  formatted = formatted.replace(
    /(@[a-zA-Z0-9_]+)/g,
    `<button class="copy-chip handle" onclick="copyToClipboard('$1')" title="タップしてIDをコピー">$1</button>`
  );
  return formatted;
}

/* --- クリップボードコピー＆通知トースト --- */
function copyToClipboard(str) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(str).catch(() => {});
  }
  showToast(`📋 「${str}」をコピーしました`);
}

function showToast(message) {
  let toast = document.getElementById("os-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "os-toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

/* --- Chatterウィンドウを最下部へスクロール --- */
function scrollChatterToBottom() {
  setTimeout(() => {
    if (typeof openWindows !== "undefined" && openWindows.sns) {
      const body = openWindows.sns.querySelector(".window-body");
      if (body) body.scrollTop = body.scrollHeight;
    }
  }, 0);
}

/* --- ローカルPCのDownloads内ファイル一覧を取得 --- */
function getLocalDownloadFiles() {
  const downloads = VIRTUAL_NETWORK?.localhost?.fs?.children?.home?.children?.user?.children?.downloads?.children;
  if (!downloads) return [];
  return Object.keys(downloads).filter(name => downloads[name]?.type === "file");
}

/* --- 添付ファイル選択メニューの開閉 --- */
function toggleAttachPicker() {
  chatterState.attachPickerOpen = !chatterState.attachPickerOpen;
  openApp("sns");
  if (chatterState.attachPickerOpen) {
    scrollChatterToBottom();
  }
}

/* --- DM依頼の受注処理 --- */
function acceptDmQuest(questId) {
  const quest = DM_REQUESTS.find(q => q.id === questId);
  if (!quest || quest.status !== "new") return;

  quest.status = "accepted";
  quest.messages.push({
    from: "me",
    text: "了解した。ターゲットのサーバーを洗ってみる。"
  });
  quest.messages.push({
    from: "client",
    text: `頼んだぞ。ターゲットのIP（${quest.targetIp}）が分かったら、Terminalから侵入してデータを抜いてくれ。`
  });

  openApp("sns");
  scrollChatterToBottom();
  showToast("🕵️ 依頼を受注しました！");
}

/* --- DMからのファイル提出＆報酬判定 --- */
function submitQuestFile(questId, fileName) {
  const quest = DM_REQUESTS.find(q => q.id === questId);
  if (!quest || quest.status !== "accepted") return;

  chatterState.attachPickerOpen = false;

  if (typeof boostProcessLoad === "function") {
    boostProcessLoad("sns", 20, 0.3, 2500);
  }

  quest.messages.push({
    from: "me",
    text: "依頼のデータを回収した。確認してくれ。",
    attachment: fileName
  });

  if (fileName === quest.targetFile) {
    quest.status = "completed";
    markQuestCompleted(quest.id);
    const newBalance = addWalletXmr(quest.reward);
    quest.messages.push({
      from: "client",
      text: `確認した。間違いなく本物だ。約束通り ${quest.reward} XMR を送金したぞ。いい仕事だった。`
    });
    openApp("sns");
    scrollChatterToBottom();
    showToast(`💰 依頼完了！ +${quest.reward} XMR（残高: ${newBalance} XMR）`);
  } else {
    quest.messages.push({
      from: "client",
      text: `……いや、「${fileName}」じゃない。俺が求めている極秘データを探して送ってくれ。`
    });
    openApp("sns");
    scrollChatterToBottom();
    showToast("⚠️ 提出したファイルが違うようです");
  }
}

/* --- Chatter画面全体のHTML生成 --- */
function renderChatterApp() {
  initChatterIfNeeded();
  const unreadCount = DM_REQUESTS.filter(d => d.unread).length;

  let html = `
    <div class="sns-header">
      <div class="sns-tabs">
        <button class="sns-tab ${chatterState.activeTab === 'timeline' ? 'active' : ''}" onclick="switchChatterTab('timeline')">
          🏠 タイムライン
        </button>
        <button class="sns-tab ${chatterState.activeTab === 'dm' ? 'active' : ''}" onclick="switchChatterTab('dm')">
          ✉️ DM ${unreadCount > 0 ? `<span class="badge">${unreadCount}</span>` : ""}
        </button>
      </div>
      ${chatterState.activeTab === "timeline"
        ? `<button class="btn btn-secondary btn-sm" onclick="refreshTimeline()">🔄 更新</button>`
        : ""
      }
    </div>
  `;

  if (chatterState.activeTab === "timeline") {
    html += `<div class="sns-feed">`;
    html += chatterState.posts.map(post => `
      <article class="post-card">
        <div class="post-top">
          <div class="post-avatar">${post.user.slice(0, 1)}</div>
          <div class="post-meta">
            <span class="post-name">${post.user} ${post.verified ? "☑️" : ""}</span>
            <span class="post-handle">${post.handle} ・ ${post.time}</span>
          </div>
        </div>
        <div class="post-body">${formatPostText(post.text)}</div>
      </article>
    `).join("");
    html += `</div>`;
  } else {
    const dm = DM_REQUESTS[0];
    const downloadFiles = getLocalDownloadFiles();

    let footerHtml = "";
    if (dm.status === "new") {
      footerHtml = `
        <button class="btn btn-primary" style="width:100%;" onclick="acceptDmQuest('${dm.id}')">
          ✅ この依頼を引き受ける（報酬 ${dm.reward} XMR）
        </button>
      `;
    } else if (dm.status === "accepted") {
      const pickerHtml = chatterState.attachPickerOpen
        ? `
          <div class="dm-attach-picker">
            <div class="dm-attach-header">
              <span>📁 Downloads から提出ファイルを選択</span>
              <button class="btn btn-secondary btn-sm" onclick="toggleAttachPicker()">閉じる</button>
            </div>
            ${downloadFiles.length > 0
              ? `
                <div class="dm-attach-list">
                  ${downloadFiles.map(file => {
                    const safeFile = escapeChatterHtml(file);
                    const jsSafeFile = file.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
                    return `
                      <button class="dm-attach-item" onclick="submitQuestFile('${dm.id}', '${jsSafeFile}')">
                        <span>📄 ${safeFile}</span>
                        <span class="dm-attach-send">提出 →</span>
                      </button>
                    `;
                  }).join("")}
                </div>
              `
              : `<div class="dm-attach-empty">Downloadsフォルダにファイルがありません。<br>Terminalから <code>download</code> コマンドで回収してください。</div>`
            }
          </div>
        `
        : "";

      footerHtml = `
        <div class="dm-footer-actions">
          <div class="dm-status-bar">
            🕵️ 調査進行中 — Terminalで <strong>scan ${dm.targetIp}</strong> から侵入開始
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="toggleAttachPicker()">
            📎 Downloadsからファイルを提出（${downloadFiles.length}件）
          </button>
          ${pickerHtml}
        </div>
      `;
    } else {
      footerHtml = `
        <div class="dm-status-bar completed">
          ✅ 依頼完了済み（報酬 ${dm.reward} XMR 受取済）
        </div>
      `;
    }

    html += `
      <div class="dm-container">
        <div class="dm-partner">
          <div class="post-avatar">G</div>
          <div>
            <div class="post-name">${dm.clientName}</div>
            <div class="post-handle">${dm.clientHandle} ・ 報酬: ${dm.reward} XMR</div>
          </div>
        </div>

        <div class="dm-messages">
          ${dm.messages.map(m => `
            <div class="dm-bubble ${m.from === 'me' ? 'mine' : 'theirs'}">
              ${m.attachment ? `<div class="dm-attachment-chip">📄 ${escapeChatterHtml(m.attachment)}</div>` : ""}
              <div>${formatPostText(m.text)}</div>
            </div>
          `).join("")}
        </div>

        <div class="dm-footer">
          ${footerHtml}
        </div>
      </div>
    `;
  }

  return html;
}
