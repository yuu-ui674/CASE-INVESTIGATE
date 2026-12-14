const CHATTER_STORAGE_KEYS = {
  COMPLETED_QUESTS: "shadow_os_completed_quests",
  LEAKED_FILES: "shadow_os_leaked_files",
  PUBLIC_IMPACT: "shadow_os_public_impact"
};

const chatterState = {
  activeTab: "timeline", // "timeline" | "dm"
  posts: [],
  initialized: false,
  attachPickerOpen: false,
  leakFormOpen: false,
  leakSelectedFile: "",
  leakHashInput: ""
};

/* --- 世論・影響力ゲージ (0〜100%) の保存・取得 --- */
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

/* --- リーク済みファイル管理 --- */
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

/* --- リーク投稿フォームの開閉・入力保持 --- */
function toggleLeakForm() {
  chatterState.leakFormOpen = !chatterState.leakFormOpen;
  if (chatterState.leakFormOpen) {
    const files = getLocalDownloadFiles();
    if (!files.includes(chatterState.leakSelectedFile)) {
      chatterState.leakSelectedFile = files[0] || "";
    }
  }
  openApp("sns");
}

function onLeakFileChange(val) {
  chatterState.leakSelectedFile = val;
}

function onLeakHashInput(val) {
  chatterState.leakHashInput = val;
}

/* --- タイムラインへの機密リーク実行 --- */
function submitLeakPost() {
  const fileName = chatterState.leakSelectedFile;
  const inputHash = (chatterState.leakHashInput || "").trim();

  if (!fileName) {
    showToast("⚠️ 添付するファイルを選択してください");
    return;
  }

  if (getLeakedFiles().includes(fileName)) {
    showToast("⚠️ このファイルはすでにリーク済みです");
    return;
  }

  const downloads = VIRTUAL_NETWORK?.localhost?.fs?.children?.home?.children?.user?.children?.downloads?.children;
  const fileNode = downloads ? downloads[fileName] : null;
  if (!fileNode || fileNode.type !== "file") {
    showToast("⚠️ ファイルが見つかりません");
    return;
  }

  if (typeof boostProcessLoad === "function") {
    boostProcessLoad("sns", 32, 0.5, 3000);
  }

  const expectedHash = extractAuthHash(fileNode.content);
  const isVerifiedLeak = Boolean(expectedHash && inputHash.toUpperCase() === expectedHash.toUpperCase());

  // プレイヤー自身のリーク投稿をタイムラインへ追加
  const myPost = {
    id: "leak_me_" + Date.now(),
    user: "Anonymous_Ghost",
    handle: "@shadow_leaker",
    verified: false,
    isLeak: true,
    time: "たった今",
    text: isVerifiedLeak
      ? `【機密告発】${fileName} の内部データを公開する。\n[証拠ハッシュ: ${expectedHash}] #内部告発 #リーク`
      : `【告発】${fileName} を入手した。企業の闇を暴く！ #リーク`
  };

  if (!isVerifiedLeak) {
    // 証拠ハッシュ不一致・未入力 → デマ扱い
    const skepticPost = {
      id: "leak_fail_" + Date.now(),
      user: "ネット監視員",
      handle: "@fact_checker_x",
      verified: false,
      time: "たった今",
      text: `@shadow_leaker 証拠の認証ハッシュが一致しない（または未添付）だな。ただの釣り画像・デマ乙。`
    };
    chatterState.posts = [skepticPost, myPost, ...chatterState.posts].slice(0, 30);
    openApp("sns");
    showToast("❌ 認証ハッシュが一致せずデマ扱いされました（ファイルの中身を確認！）");
    return;
  }

  // 本物のリーク成功！
  markFileLeaked(fileName);
  chatterState.leakFormOpen = false;
  chatterState.leakHashInput = "";

  const matchedQuest = DM_REQUESTS.find(q => q.targetFile === fileName);
  const impactGain = matchedQuest ? (matchedQuest.leakImpact || 30) : 20;
  const nextImpact = addPublicImpact(impactGain);

  // 関連するDM依頼があれば「リーク済み（裏切り）」へ更新
  if (matchedQuest && matchedQuest.status !== "completed") {
    matchedQuest.status = "leaked";
    matchedQuest.unread = true;
    matchedQuest.messages.push({
      from: "client",
      text: `おい…${fileName} をタイムラインにバラ撒いたな？俺との契約を反故にしやがって。報酬の ${matchedQuest.reward} XMR は無しだ！`
    });
  }

  // バズ・炎上リプライを一気にタイムラインへ流し込む
  const buzzSource = (matchedQuest && matchedQuest.leakBuzzPosts)
    ? matchedQuest.leakBuzzPosts
    : [
        {
          user: "裏社会ニュース速報",
          handle: "@underground_news",
          verified: true,
          text: `【速報】${fileName} の極秘データが認証ハッシュ付きで流出！真贋確認が取れ、SNS上が騒然としています。 #内部告発`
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
  showToast(`🔥 リーク大炎上！ 世論影響力 +${impactGain}%（現在 ${nextImpact}%）`);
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
        ? `
          <div class="sns-header-actions">
            <button class="btn btn-danger btn-sm" onclick="toggleLeakForm()">📢 リーク</button>
            <button class="btn btn-secondary btn-sm" onclick="refreshTimeline()">🔄 更新</button>
          </div>
        `
        : ""
      }
    </div>
  `;

  if (chatterState.activeTab === "timeline") {
    // 世論・影響力ゲージ
    html += `
      <div class="sns-impact-bar">
        <div class="sns-impact-top">
          <span>🔥 世論・影響力 (Public Impact)</span>
          <strong>${impact}%</strong>
        </div>
        <div class="market-bar-track">
          <div class="market-bar-fill impact-fill" style="width:${impact}%"></div>
        </div>
      </div>
    `;

    // リーク投稿フォーム
    if (chatterState.leakFormOpen) {
      const optionsHtml = downloadFiles.length > 0
        ? downloadFiles.map(f => `
            <option value="${escapeChatterHtml(f)}" ${chatterState.leakSelectedFile === f ? "selected" : ""}>
              📄 ${escapeChatterHtml(f)}
            </option>
          `).join("")
        : `<option value="">（Downloadsにファイルがありません）</option>`;

      html += `
        <div class="leak-form-box">
          <div class="leak-form-title">📢 機密データの匿名リーク投稿</div>
          <p class="leak-form-desc">
            盗み出したファイルと、中身に記載された <code>[認証ハッシュ]</code> を入力して世論へ暴露します。
          </p>
          <div class="leak-field">
            <label>添付データ (Downloads)</label>
            <select class="leak-input" onchange="onLeakFileChange(this.value)">
              ${optionsHtml}
            </select>
          </div>
          <div class="leak-field">
            <label>証拠となる認証ハッシュ</label>
            <input
              type="text"
              class="leak-input"
              placeholder="例: 9F8A-22C1-SIRIUS-004"
              value="${escapeChatterHtml(chatterState.leakHashInput)}"
              oninput="onLeakHashInput(this.value)"
            />
          </div>
          <div class="leak-form-actions">
            <button class="btn btn-danger btn-sm" onclick="submitLeakPost()" ${downloadFiles.length === 0 ? "disabled" : ""}>
              🔥 タイムラインへ暴露する
            </button>
            <button class="btn btn-secondary btn-sm" onclick="toggleLeakForm()">キャンセル</button>
          </div>
        </div>
      `;
    }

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
        <div class="post-body">${formatPostText(post.text)}</div>
      </article>
    `).join("");
    html += `</div>`;
  } else {
    const dm = DM_REQUESTS[0];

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
            🕵️ 調査進行中 — 売るか、タイムラインでリークするかはあなた次第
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
          🔥 タイムラインへリーク済み（依頼は破棄・世論が変動）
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
