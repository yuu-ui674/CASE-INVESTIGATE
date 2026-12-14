const CHATTER_STORAGE_KEYS = {
  COMPLETED_QUESTS: "shadow_os_completed_quests",
  LEAKED_FILES: "shadow_os_leaked_files",
  PUBLIC_IMPACT: "shadow_os_public_impact"
};

const chatterState = {
  activeTab: "timeline", // "timeline" | "dm"
  selectedDmId: "quest_01",
  posts: [],
  initialized: false,
  attachPickerOpen: false,
  composerAttachOpen: false,
  postText: "",
  selectedAttachFile: "",
  attachHashInput: ""
};

/* --- 世論・注目度 (0〜100%) の保存・取得 --- */
function getPublicImpact() {
  const saved = localStorage.getItem(CHATTER_STORAGE_KEYS.PUBLIC_IMPACT);
  const parsed = Number(saved);
  return Number.isNaN(parsed) ? 0 : Math.min(100, Math.max(0, parsed));
}

function addPublicImpact(amount) {
  const next = Math.min(100, Math.max(0, getPublicImpact() + amount));
  localStorage.setItem(CHATTER_STORAGE_KEYS.PUBLIC_IMPACT, String(next));
  return next;
}

/* --- 投稿済み（暴露済み）ファイル管理 --- */
function getLeakedFiles() {
  try {
    const saved = localStorage.getItem(CHATTER_STORAGE_KEYS.LEAKED_FILES);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function markFileLeaked(fileName) {
  const leaked = getLeakedFiles();
  if (!leaked.includes(fileName)) {
    leaked.push(fileName);
    localStorage.setItem(CHATTER_STORAGE_KEYS.LEAKED_FILES, JSON.stringify(leaked));
  }
}

/* --- 完了済み依頼の保存・取得 --- */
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
  const leaked = getLeakedFiles();
  DM_REQUESTS.forEach((dm) => {
    if (completed.includes(dm.id)) {
      dm.status = "completed";
      dm.unread = false;
    } else if (leaked.includes(dm.targetFile)) {
      dm.status = "leaked";
      dm.unread = false;
    }
  });
}

/* --- 解放済みのDM一覧を取得 --- */
function getUnlockedDmRequests() {
  syncCompletedQuests();
  return DM_REQUESTS.filter((dm) => {
    if (!dm.unlockAfter) return true;
    const prev = DM_REQUESTS.find((q) => q.id === dm.unlockAfter);
    return prev && (prev.status === "completed" || prev.status === "leaked");
  });
}

/* --- 表示するDMスレッドを切り替え --- */
function selectDmThread(questId) {
  chatterState.selectedDmId = questId;
  chatterState.attachPickerOpen = false;
  const target = DM_REQUESTS.find((q) => q.id === questId);
  if (target) target.unread = false;
  openApp("sns");
}

/* --- 案件決着時の次チャプター解放＆エンディング判定 --- */
function checkChapterProgressAndEnding(finishedQuestId) {
  const nextQuest = DM_REQUESTS.find((q) => q.unlockAfter === finishedQuestId);
  if (nextQuest) {
    nextQuest.unread = true;
    setTimeout(() => {
      showToast(`📩 ${nextQuest.clientName} から新しいDMが届きました！`);
    }, 1200);
    return;
  }

  // 全案件が決着済みならマルチエンディングを発動
  const allResolved = DM_REQUESTS.every((q) => q.status === "completed" || q.status === "leaked");
  if (allResolved && typeof triggerEnding === "function") {
    setTimeout(() => {
      triggerEnding();
    }, 1500);
  }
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

/* --- ファイル本文から [認証ハッシュ] を抽出 --- */
function extractAuthHash(content) {
  if (!content) return null;
  const match = String(content).match(/\[認証ハッシュ\]\s*([A-Za-z0-9\-_]+)/);
  return match ? match[1].trim() : null;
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
  if (typeof ensureLocalDownloadsLoaded === "function") {
    ensureLocalDownloadsLoaded();
  }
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

/* --- スクロール連動：下に読むとタブバーが隠れ、上から下にスクロール（上方向に戻す）と出現 --- */
function initChatterScrollBehavior() {
  if (typeof openWindows === "undefined" || !openWindows.sns) return;
  const body = openWindows.sns.querySelector(".window-body");
  if (!body) return;

  let lastScrollTop = body.scrollTop;
  body.onscroll = () => {
    const header = body.querySelector(".sns-header");
    if (!header) return;

    const currentTop = body.scrollTop;
    if (currentTop <= 20) {
      header.classList.remove("sns-header-hidden");
    } else if (currentTop > lastScrollTop + 8 && currentTop > 50) {
      header.classList.add("sns-header-hidden");
    } else if (currentTop < lastScrollTop - 6) {
      header.classList.remove("sns-header-hidden");
    }
    lastScrollTop = currentTop;
  };
}

/* --- タイムライン更新ボタン --- */
function refreshTimeline() {
  const newPosts = [generateRandomPost(), generateRandomPost()];
  chatterState.posts = [...newPosts, ...chatterState.posts].slice(0, 30);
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

/* --- ポスト入力・添付操作 --- */
function onPostTextInput(val) {
  chatterState.postText = val;
}

function toggleComposerAttach() {
  chatterState.composerAttachOpen = !chatterState.composerAttachOpen;
  if (chatterState.composerAttachOpen) {
    const files = getLocalDownloadFiles();
    if (!files.includes(chatterState.selectedAttachFile)) {
      chatterState.selectedAttachFile = files[0] || "";
    }
  } else {
    chatterState.selectedAttachFile = "";
    chatterState.attachHashInput = "";
  }
  openApp("sns");
}

function onComposerFileChange(val) {
  chatterState.selectedAttachFile = val;
}

function onComposerHashInput(val) {
  chatterState.attachHashInput = val;
}

/* --- 通常のポスト送信（添付ファイル＋ハッシュがあれば機密告発として判定） --- */
function submitChatterPost() {
  const text = (chatterState.postText || "").trim();
  const fileName = chatterState.composerAttachOpen ? chatterState.selectedAttachFile : "";
  const hashInput = (chatterState.attachHashInput || "").trim();

  if (!text && !fileName) {
    showToast("ポスト内容を入力するか、ファイルを添付してください");
    return;
  }

  if (typeof boostProcessLoad === "function") {
    boostProcessLoad("sns", fileName ? 30 : 14, fileName ? 0.4 : 0.2, 2400);
  }

  // ファイル添付なしの通常ポスト
  if (!fileName) {
    const normalPost = {
      id: "me_" + Date.now(),
      user: "You",
      handle: "@shadow_user",
      verified: false,
      time: "たった今",
      text: text
    };
    chatterState.posts = [normalPost, ...chatterState.posts].slice(0, 30);
    chatterState.postText = "";
    openApp("sns");
    showToast("ポストを投稿しました");
    return;
  }

  // ファイル添付ありのポスト
  if (getLeakedFiles().includes(fileName)) {
    showToast("⚠️ このファイルはすでに投稿済みです");
    return;
  }

  if (typeof ensureLocalDownloadsLoaded === "function") {
    ensureLocalDownloadsLoaded();
  }
  const downloads = VIRTUAL_NETWORK?.localhost?.fs?.children?.home?.children?.user?.children?.downloads?.children;
  const fileNode = downloads ? downloads[fileName] : null;
  if (!fileNode || fileNode.type !== "file") {
    showToast("⚠️ 添付ファイルが見つかりません");
    return;
  }

  const expectedHash = extractAuthHash(fileNode.content);
  const hashMatchesInput = Boolean(expectedHash && hashInput.toUpperCase() === expectedHash.toUpperCase());
  const hashMatchesBody = Boolean(expectedHash && text.toUpperCase().includes(expectedHash.toUpperCase()));
  const isVerified = hashMatchesInput || hashMatchesBody;

  const postBodyText = text || `${fileName} のデータを共有する。`;
  const myPost = {
    id: "me_file_" + Date.now(),
    user: "You",
    handle: "@shadow_user",
    verified: false,
    attachment: fileName,
    verifiedHash: isVerified ? expectedHash : "",
    isLeak: isVerified,
    time: "たった今",
    text: postBodyText
  };

  chatterState.postText = "";
  chatterState.composerAttachOpen = false;
  chatterState.selectedAttachFile = "";
  chatterState.attachHashInput = "";

  if (!isVerified) {
    const skepticPost = {
      id: "reply_skeptic_" + Date.now(),
      user: "ネット監視員",
      handle: "@fact_checker_x",
      verified: false,
      time: "たった今",
      text: `@shadow_user 添付ファイルの認証ハッシュが確認できないな。証拠不十分でただの釣り投稿じゃないか？`
    };
    chatterState.posts = [skepticPost, myPost, ...chatterState.posts].slice(0, 30);
    openApp("sns");
    showToast("ポストしました（認証ハッシュ未一致のため反応は薄め）");
    return;
  }

  // ハッシュ一致 → 本物のデータとして拡散・炎上！
  markFileLeaked(fileName);

  const matchedQuest = DM_REQUESTS.find(q => q.targetFile === fileName);
  const impactGain = matchedQuest ? (matchedQuest.leakImpact || 30) : 20;
  const nextImpact = addPublicImpact(impactGain);

  if (matchedQuest && matchedQuest.status !== "completed") {
    matchedQuest.status = "leaked";
    checkChapterProgressAndEnding(matchedQuest.id);
    matchedQuest.unread = true;
    matchedQuest.messages.push({
      from: "client",
      text: `おい…${fileName} をタイムラインにポストしたな？俺との契約を反故にしやがって。報酬の ${matchedQuest.reward} XMR は無しだ！`
    });
  }

  const buzzSource = (matchedQuest && matchedQuest.leakBuzzPosts)
    ? matchedQuest.leakBuzzPosts
    : [
        {
          user: "裏社会ニュース速報",
          handle: "@underground_news",
          verified: true,
          text: `【速報】${fileName} の内部データが認証ハッシュ付きで投稿され拡散中！真贋確認が取れSNS上が騒然としています。 #トレンド`
        }
      ];

  const buzzPosts = buzzSource.map((p, idx) => ({
    id: `buzz_${Date.now()}_${idx}`,
    user: p.user,
    handle: p.handle,
    verified: p.verified,
    isBuzz: true,
    time: "たった今",
    text: p.text
  }));

  chatterState.posts = [...buzzPosts, myPost, ...chatterState.posts].slice(0, 30);
  openApp("sns");
  showToast(`🔥 ポストが大拡散！ 世論トレンド +${impactGain}%（現在 ${nextImpact}%）`);
}

/* --- テキスト内のIPアドレスや@IDをタップコピー可能に変換 --- */
function formatPostText(text) {
  let formatted = escapeChatterHtml(text).replace(/\n/g, "<br>");
  formatted = formatted.replace(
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
  }, 2400);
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
  if (typeof ensureLocalDownloadsLoaded === "function") {
    ensureLocalDownloadsLoaded();
  }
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
    checkChapterProgressAndEnding(quest.id);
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
  const unlockedDms = getUnlockedDmRequests();
  const unreadCount = unlockedDms.filter(d => d.unread).length;
  const impact = getPublicImpact();
  const downloadFiles = getLocalDownloadFiles();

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
    const fileOptionsHtml = downloadFiles.length > 0
      ? downloadFiles.map(f => `
          <option value="${escapeChatterHtml(f)}" ${chatterState.selectedAttachFile === f ? "selected" : ""}>
            📄 ${escapeChatterHtml(f)}
          </option>
        `).join("")
      : `<option value="">（Downloadsにファイルがありません）</option>`;

    html += `
      <div class="post-composer">
        <textarea
          class="composer-textarea"
          rows="2"
          placeholder="いまどうしてる？（ファイル添付やハッシュ記載も可能）"
          oninput="onPostTextInput(this.value)"
        >${escapeChatterHtml(chatterState.postText)}</textarea>

        ${chatterState.composerAttachOpen ? `
          <div class="composer-attach-box">
            <select class="leak-input" onchange="onComposerFileChange(this.value)">
              ${fileOptionsHtml}
            </select>
            <input
              type="text"
              class="leak-input"
              placeholder="認証ハッシュ（任意 / 本文に記載でも可）"
              value="${escapeChatterHtml(chatterState.attachHashInput)}"
              oninput="onComposerHashInput(this.value)"
            />
          </div>
        ` : ""}

        <div class="composer-footer">
          <button class="btn btn-secondary btn-sm" onclick="toggleComposerAttach()">
            ${chatterState.composerAttachOpen ? "✕ 添付をやめる" : "📎 ファイルを添付"}
          </button>
          <div class="composer-right">
            <span class="composer-trend-pill" title="世論への影響度">📈 世論 ${impact}%</span>
            <button class="btn btn-primary btn-sm" onclick="submitChatterPost()">ポストする</button>
          </div>
        </div>
      </div>
    `;

    html += `<div class="sns-feed">`;
    html += chatterState.posts.map(post => `
      <article class="post-card ${post.isLeak ? "post-leak" : ""} ${post.isBuzz ? "post-buzz" : ""}">
        <div class="post-top">
          <div class="post-avatar">${post.user.slice(0, 1)}</div>
          <div class="post-meta">
            <span class="post-name">${post.user} ${post.verified ? "☑️" : ""}</span>
            <span class="post-handle">${post.handle} ・ ${post.time}</span>
          </div>
        </div>
        ${post.attachment ? `
          <div class="post-attachment-bar">
            <span>📄 ${escapeChatterHtml(post.attachment)}</span>
            ${post.verifiedHash ? `<span class="post-hash-badge">🔑 ${escapeChatterHtml(post.verifiedHash)}</span>` : ""}
          </div>
        ` : ""}
        <div class="post-body">${formatPostText(post.text)}</div>
      </article>
    `).join("");
    html += `</div>`;
  } else {
    const dm = unlockedDms.find(q => q.id === chatterState.selectedDmId) || unlockedDms[unlockedDms.length - 1];
const threadTabsHtml = unlockedDms.length > 1
  ? `
    <div class="dm-thread-list">
      ${unlockedDms.map(q => `
        <button class="dm-thread-chip ${q.id === dm.id ? "active" : ""}" onclick="selectDmThread('${q.id}')">
          ${q.clientName} ${q.unread ? "🔴" : ""}
        </button>
      `).join("")}
    </div>
  `
  : "";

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
            🕵️ 調査進行中 — 納品するか、タイムラインへポストするかはあなた次第
          </div>
          <button class="btn btn-primary" style="width:100%;" onclick="toggleAttachPicker()">
            📎 Downloadsからファイルを提出（${downloadFiles.length}件）
          </button>
          ${pickerHtml}
        </div>
      `;
    } else if (dm.status === "leaked") {
      footerHtml = `
        <div class="dm-status-bar leaked">
          🔥 タイムラインへ公開済み（依頼は破棄・世論が変動）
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
      ${threadTabsHtml}
      <div class="dm-container">
    html += `
      <div class="dm-container">
        <div class="dm-partner">
          <div class="post-avatar">${dm.clientName.slice(0, 1)}</div>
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
