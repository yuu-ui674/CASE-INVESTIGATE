/* --- アプリ開閉 --- */
function openApp(appId) {
  winEl.classList.remove("hidden");

  if (appId === "settings") {
    titleEl.textContent = "⚙️ Settings";
    activeAppEl.textContent = "Settings";
    bodyEl.innerHTML = renderSettingsApp();
    bindWallpaperInput();
    return;
  }

  if (appId === "sns") {
    titleEl.textContent = "🌐 Chatter";
    activeAppEl.textContent = "Chatter";
    bodyEl.innerHTML = renderChatterApp();
    return;
  }

  const placeholders = {
    terminal: { title: "💻 Terminal", icon: "💻", name: "Terminal" },
    darkweb: { title: "🧅 OnionMarket", icon: "🧅", name: "OnionMarket" },
    files: { title: "📁 Files", icon: "📁", name: "Files" }
  };

  const app = placeholders[appId];
  titleEl.textContent = app.title;
  activeAppEl.textContent = app.name;
  bodyEl.innerHTML = `
    <div class="placeholder-box">
      <div class="big-icon">${app.icon}</div>
      <p><strong>${app.name}</strong> は次のステップで実装します。</p>
    </div>
  `;
}
