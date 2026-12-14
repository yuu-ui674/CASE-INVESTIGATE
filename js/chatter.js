const chatterState = {
  activeTab: "timeline", // "timeline" | "dm"
  posts: [],
  initialized: false
};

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

/* --- 初回起動時にタイムラインを構築 --- */
function initChatterIfNeeded() {
  if (chatterState.initialized) return;
  chatterState.initialized = true;

  // ランダム投稿4件 ＋ ストーリー投稿を混ぜて配置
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
  showToast("新着ポストを2件読み込みました");
}

/* --- タブ切り替え --- */
function switchChatterTab(tab) {
  chatterState.activeTab = tab;
  if (tab === "dm") {
    DM_REQUESTS.forEach(dm => dm.unread = false);
  }
  openApp("sns");
}

/* --- テキスト内のIPアドレスや@IDをタップコピー可能に変換 --- */
function formatPostText(text) {
  // IPアドレスの変換
  let formatted = text.replace(
    /\b(\d{1,3}(?:\.\d{1,3}){3})\b/g,
    `<button class="copy-chip ip" onclick="copyToClipboard('$1')" title="タップしてIPをコピー">📍 $1</button>`
  );
  // @ユーザーIDの変換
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
  showToast("🕵️ 依頼を受注しました！");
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
              ${formatPostText(m.text)}
            </div>
          `).join("")}
        </div>

        <div class="dm-footer">
          ${dm.status === "new"
            ? `<button class="btn btn-primary" style="width:100%;" onclick="acceptDmQuest('${dm.id}')">✅ この依頼を引き受ける（報酬 ${dm.reward} XMR）</button>`
            : `<div class="dm-status-bar">🕵️ 調査進行中 — ターゲットIP: <strong>${dm.targetIp}</strong>（次のステップでTerminalから侵入可能になります）</div>`
          }
        </div>
      </div>
    `;
  }

  return html;
}
