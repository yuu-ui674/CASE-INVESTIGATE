const SNS_DICTIONARY = {
  // 投稿するユーザーたち
  users: [
    { name: "テック速報Japan", handle: "@tech_news_jp", verified: true },
    { name: "匿名希望のエンジニア", handle: "@dev_anon_99", verified: false },
    { name: "サイバー防犯監視bot", handle: "@cyber_watch_bot", verified: true },
    { name: "港区の投資家K", handle: "@investor_k_tokyo", verified: false },
    { name: "深夜のラーメン部", handle: "@ramen_midnight", verified: false },
    { name: "都市伝説アーカイブ", handle: "@urban_myth_lab", verified: false },
    { name: "ネオ東京交通情報", handle: "@neotokyo_traffic", verified: true },
    { name: "フリーランス保安官", handle: "@sec_freelancer", verified: false },
    { name: "学生ハッカー見習い", handle: "@script_kiddie01", verified: false },
    { name: "社会の裏側チャンネル", handle: "@dark_side_ch", verified: false }
  ],

  // 架空の企業・サービス名
  companies: [
    "アークス製薬",
    "クロノス銀行",
    "ネオ・ロジスティクス",
    "ゼファー通信",
    "ヘリオス重工",
    "シリウスAI研究所",
    "ヴァルハラ証券"
  ],

  // 世間で起きている出来事・噂
  events: [
    "また深夜の緊急メンテナンスやってるらしい",
    "社内サーバーの認証エラーが朝から止まらない",
    "機密データがダークウェブに流出したって噂は本当か？",
    "新システムのセキュリティがガバガバすぎる件",
    "広報アカウントが謎の文字列を誤爆して即消ししたらしい",
    "株価が急に不自然な動きをしてる",
    "内部告発のリーク文書が一部で出回ってるみたいだ",
    "アクセス集中でログイン画面が完全に落ちてる"
  ],

  // リアクション・締めの一言
  reactions: [
    "これ絶対なんか隠してるだろ…。",
    "現場のエンジニアに同情するわ。",
    "続報待ち。誰か詳しい人いる？",
    "最近こういうサイバー系のトラブル多すぎない？",
    "普通にヤバくて草も生えない。",
    "念のためパスワード変えといた方がいいかも。",
    "裏で情報屋が動いてるって噂もあるしな。"
  ],

  // ハッシュタグ
  tags: [
    "#情報漏洩",
    "#サイバーセキュリティ",
    "#企業闇",
    "#速報",
    "#メンテナンス",
    "#拡散希望",
    "#裏社会"
  ],

  // 文章の組み立てテンプレート
  templates: [
    "{company}、{event}。{reaction} {tag}",
    "【話題】{company}で{event}とのこと。{reaction}",
    "おいおい、{company}が{event}ってマジかよ… {tag}",
    "{event}（{company}関連）。{reaction}",
    "さっき聞いた話だけど、{company}で{event}らしい。{tag}"
  ]
};
