const gameState = {
  day: 1,
  coin: 100,
  buzz: 0,
  usedRam: 0,
  maxRam: 8,
  ownedTools: [],
  termLogs: ["SHADOW_OS Terminal Ready. `help` でコマンド一覧を表示します。"]
};

function updateStatusUI() {
  document.getElementById("stat-day").textContent = gameState.day;
  document.getElementById("stat-coin").textContent = gameState.coin;
  document.getElementById("stat-ram").textContent = `${gameState.usedRam} / ${gameState.maxRam}`;
  document.getElementById("stat-buzz").textContent = gameState.buzz;
}

function openApp(appName) {
  const win = document.getElementById("window");
  const title = document.getElementById("window-title");
  const body = document.getElementById("window-body");

  win.classList.remove("hidden");
  if (appName === "sns") {
    title.textContent = "🌐 Chatter (SNS & DM)";
    body.innerHTML = renderSnsApp();
  } else if (appName === "darkweb") {
    title.textContent = "🧅 OnionMarket (Dark Web)";
    body.innerHTML = renderDarkWebApp();
  } else if (appName === "terminal") {
    title.textContent = "💻 Terminal";
    body.innerHTML = renderTerminalApp();
  }
}

function closeApp() {
  document.getElementById("window").classList.add("hidden");
}

function buyTool(toolId) {
  const tool = TOOLS_DATA.find(t => t.id === toolId);
  if (!tool || gameState.coin < tool.price) return;
  gameState.coin -= tool.price;
  gameState.usedRam += tool.ram;
  gameState.ownedTools.push(tool.id);
  updateStatusUI();
  openApp("darkweb");
}

updateStatusUI();
