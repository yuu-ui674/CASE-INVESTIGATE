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
          text: "流出ファイルのハッシュ検証が完了。シリウスAI研究所の内部署名と完全一致。同社株価が時間外取引で急落しています。"
      }
    ]
  }, // ← quest_01 の末尾にカンマ「,」を付けて以下を追記

  {
    id: "quest_02",
    unlockAfter: "quest_01",
    clientName: "Cipher Broker",
    clientHandle: "@cipher_x",
    unread: true,
    status: "new",
    messages: [
      {
        from: "client",
        text: "シリウスAIの件、裏界隈で話題になっているぞ。あんたの手腕を見込んで次の仕事だ。"
      },
      {
        from: "client",
        text: "シリウスの中枢ゲートウェイ（10.88.12.50）に侵入し、スポンサーの極秘ログ『puppet_master_log.dat』を抜いてくれ。\n※上位サーバーは関連データの[認証ハッシュ]を crack コマンドに添えないと突破できないぞ。"
      }
    ],
    targetHandle: "@sirius_ai",
    targetIp: "10.88.12.50",
    targetFile: "puppet_master_log.dat",
    reward: 300,
    leakImpact: 35,
    leakBuzzPosts: [
      {
        user: "裏社会ニュース速報",
        handle: "@underground_news",
        verified: true,
        text: "【独自】シリウスAIの背後に謎の巨大シンジケート『VOID』の存在が浮上！流出した内部ログの認証ハッシュも本物と確認。 #VOIDの闇"
      },
      {
        user: "調査報道記者K",
        handle: "@press_k_tokyo",
        verified: true,
        text: "このログに記載された中継IPと送金記録…政界のトップまで繋がっている可能性がある。続報を追います。 #VOIDの闇"
      }
    ]
  },

  {
    id: "quest_03",
    unlockAfter: "quest_02",
    clientName: "Architect [VOID]",
    clientHandle: "@void_architect",
    unread: true,
    status: "new",
    messages: [
      {
        from: "client",
        text: "よくここまで辿り着いたな、ハッカー。我々が『VOID』だ。"
      },
      {
        from: "client",
        text: "最後のテストだ。我々の最深部サーバー（203.0.113.99）から『syndicate_ledger.dat』を取り出し、我々に納品して仲間になるか…それとも世間に晒すか。お前の選択を見せろ。"
      }
    ],
    targetHandle: "@void_architect",
    targetIp: "203.0.113.99",
    targetFile: "syndicate_ledger.dat",
    reward: 600,
    leakImpact: 40,
    leakBuzzPosts: [
      {
        user: "裏社会ニュース速報",
        handle: "@underground_news",
        verified: true,
        text: "【緊急速報】匿名組織『VOID』のマスター台帳が完全流出！政財界の不正記録が世界中に公開され、各地で大規模デモが発生中！！ #VOID崩壊"
      },
      {
        user: "ネオ東京市民A",
        handle: "@citizen_neo99",
        verified: false,
        text: "時代が変わったぞ！！隠されてた真実が全部暴かれた！！ #VOID崩壊"
      }
    ]
  }
];
];
