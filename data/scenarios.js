// ストーリー・依頼に連動する固定タイムライン投稿
const INITIAL_STORY_POSTS = [
  {
    id: "post_kuroda_01",
    user: "Kuroda_Dev",
    handle: "@kuroda_lab",
    verified: false,
    time: "12分前",
    text: "極秘プロジェクトのデータ移行完了。テスト用サーバーは 192.168.44.10 に立てた。外部からは見えないはず…。"
  },
  {
    id: "post_news_01",
    user: "裏社会ニュース速報",
    handle: "@underground_news",
    verified: true,
    time: "34分前",
    text: "大手研究機関『シリウスAI研究所』の元主任研究員が先週から連絡不通に。極秘データの持ち出し疑惑が浮上。 #内部告発"
  }
];

// DMで届く依頼データ
const DM_REQUESTS = [
  {
    id: "quest_01",
    clientName: "Ghost Buyer",
    clientHandle: "@ghost_buyer",
    unread: true,
    status: "new", // new(未受注) | accepted(調査中) | completed(完了)
    messages: [
      {
        from: "client",
        text: "よう、噂の新人情報屋だな。早速だが最初の仕事だ。"
      },
      {
        from: "client",
        text: "シリウスAI研究所の元研究員 @kuroda_lab が持ち出した極秘データを回収してほしい。奴は自分のタイムラインでうっかりサーバーのIPを漏らしているはずだ。"
      }
    ],
    targetHandle: "@kuroda_lab",
    targetIp: "192.168.44.10",
    targetFile: "sirius_project_x.dat",
    reward: 150
  }
];
