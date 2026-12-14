// OnionMarketで販売するツール一覧（後からここに追加するだけで商品が増える）
const TOOLS_DATA = [
  {
    id: "scanner_pro",
    name: "PortScanner Pro",
    category: "RECON",
    price: 50,
    ssd: 4, // インストールに必要なSSD容量 (GB)
    ram: 2, // 起動時のメモリ消費目安 (GB) ※購入制限なし
    unlockCmd: "deepscan",
    desc: "通常スキャンでは見えないポート構成や脆弱性詳細を解析する上位スキャナ。Terminalで 'deepscan [IP]' が解禁されます。"
  },
  {
    id: "ghost_proxy",
    name: "GhostProxy v1.2",
    category: "STEALTH",
    price: 80,
    ssd: 6,
    ram: 3,
    unlockCmd: "proxy",
    desc: "多段中継で接続元を偽装し、逆探知リスクを軽減するステルスツール。Terminalで 'proxy' コマンドが解禁されます。"
  }
];
