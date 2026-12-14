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
    status: "new", // new(未受注) | accepted(調査中) | completed(納品完了) | leaked(リーク済)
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
    reward: 150,
    leakImpact: 35,
    leakBuzzPosts: [
      {
        user: "裏社会ニュース速報",
        handle: "@underground_news",
        verified: true,
        text: "【速報】シリウスAI研究所の極秘アルゴリズム設計データが認証ハッシュ付きで流出！市民SNSの自動監視・誘導計画が明るみに出て大炎上中。 #シリウス疑惑 #内部告発"
      },
      {
        user: "ネオ東京市民A",
        handle: "@citizen_neo99",
        verified: false,
        text: "認証ハッシュまで一致してるってマジかよ…俺たちのタイムラインずっとAIに操作されてたのか！？拡散しろ！！ #シリウス疑惑"
      },
      {
        user: "TechWatch JP",
        handle: "@techwatch_jp",
        verified: true,
        text: "流出ファイルのハッシュ検証が完了。シリウスAI研究所の内部署名と完全一致。同社株価が時間外取引で急落しています。"
      }
    ]
  }
];
