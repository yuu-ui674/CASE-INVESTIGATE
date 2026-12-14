// 初期のSNSタイムライン投稿
const TIMELINE_POSTS = [
  {
    user: "Kuroda_Dev",
    handle: "@kuroda_lab",
    text: "極秘プロジェクトのデータ移行完了。IPは `192.168.44.10` 。誰にもバレるなよ…。"
  },
  {
    user: "裏社会ニュース速報",
    handle: "@underground_news",
    text: "最近、大手企業から内部データを抜いてSNSに晒す謎の情報屋が話題になっているらしい。"
  }
];

// DMで届く依頼データ
const SCENARIOS_DATA = [
  {
    id: "quest_01",
    clientName: "匿名の依頼人",
    clientHandle: "@ghost_buyer",
    dmText: "よう、腕利きの情報屋だな。`@kuroda_lab` が隠してるサーバーを調べて、中の機密ファイルを抜いてくれ。闇市で `PortScanner` を買ってターミナルで `scan 192.168.44.10` を打てば抜けるはずだ。",
    targetIp: "192.168.44.10",
    secretFile: "project_eclipse.dat",
    leakPostText: "【拡散希望】Kuroda_Devのサーバーから極秘データ `project_eclipse.dat` を入手。違法実験の証拠がすべて記録されている！ #内部告発",
    reward: 150,
    hacked: false,   // ハッキングしてデータ入手済みか
    resolved: false  // 渡すかリークするか決断済みか
  }
];
