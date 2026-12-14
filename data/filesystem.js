const VIRTUAL_NETWORK = {
  localhost: {
    hostname: "shadow-os",
    user: "user",
    home: "/home/user",
    locked: false,
    fs: {
      type: "dir",
      children: {
        home: {
          type: "dir",
          children: {
            user: {
              type: "dir",
              children: {
                downloads: {
                  type: "dir",
                  children: {}
                },
                notes: {
                  type: "dir",
                  children: {
                    "memo.txt": {
                      type: "file",
                      content: "【操作メモ】\n1. ChatterでターゲットのIPを探す\n2. scan [IP] で状態を確認\n3. crack [IP] でロック解除 → connect [IP] で侵入\n4. ls / cd / cat でファイルを探し、download で回収する"
                    }
                  }
                },
                "readme.txt": {
                  type: "file",
                  content: "SHADOW_OS Terminalへようこそ。\nまずは 'help' と入力して使用可能なコマンドを確認してください。"
                }
              }
            }
          }
        },
        etc: {
          type: "dir",
          children: {
            "os-release": {
              type: "file",
              content: "NAME=\"SHADOW_OS\"\nVERSION=\"0.1 (Prototype)\"\nKERNEL=\"ShadowLinux 6.1-mini\""
            }
          }
        }
      }
    }
  },

  "192.168.44.10": {
    hostname: "kuroda-test-srv",
    user: "root",
    home: "/home/kuroda",
    locked: true,
    security: "Weak SSH Auth (v1.9)",
    ports: ["22/tcp (SSH - Vulnerable)", "80/tcp (HTTP)"],
    desc: "Kuroda_Dev の非公開テスト用サーバー",
    fs: {
      type: "dir",
      children: {
        home: {
          type: "dir",
          children: {
            kuroda: {
              type: "dir",
              children: {
                "memo.txt": {
                  type: "file",
                  content: "シリウスAI研究所から持ち出した極秘データは /secret フォルダに隔離した。\n外部からは見えないはずだが、念のため早めに別サーバーへ移すこと。"
                }
              }
            }
          }
        },
        var: {
          type: "dir",
          children: {
            log: {
              type: "dir",
              children: {
                "auth.log": {
                  type: "file",
                  content: "[02:14:09] sshd: Accepted password for kuroda from 10.0.0.5\n[02:18:42] sudo: kuroda moved sirius_project_x.dat -> /secret/\n[02:20:01] sshd: Session closed for user kuroda"
                }
              }
            }
          }
        },
        secret: {
          type: "dir",
          children: {
            "sirius_project_x.dat": {
              type: "file",
              content: "=== TOP SECRET: PROJECT SIRIUS-X ===\n[分類] 社外秘 / 持ち出し厳禁\n[概要] 市民のSNS投稿を自動監視・誘導する次世代AIアルゴリズムの設計データ。\n[認証ハッシュ] 9F8A-22C1-SIRIUS-004\n===================================="
            }
          }
        }
      }
    }
  }
          secret: {
          type: "dir",
          children: {
            "sirius_project_x.dat": {
              type: "file",
              content: "=== TOP SECRET: PROJECT SIRIUS-X ===\n[分類] 社外秘 / 持ち出し厳禁\n[概要] 市民のSNS投稿を自動監視・誘導する次世代AIアルゴリズムの設計データ。\n[認証ハッシュ] 9F8A-22C1-SIRIUS-004\n===================================="
            }
          }
        }
      }
    }
  }, // ← ここにカンマ「,」を付けて、以下を追記

  "10.88.12.50": {
    hostname: "sirius-core-gw",
    user: "sysadmin",
    home: "/srv/sirius",
    locked: true,
    requiredHash: "9F8A-22C1-SIRIUS-004",
    security: "Hash-Locked Gateway (SIRIUS-AUTH)",
    ports: ["22/tcp (SSH)", "443/tcp (Internal API)"],
    desc: "シリウスAI研究所・中枢データゲートウェイ",
    fs: {
      type: "dir",
      children: {
        srv: {
          type: "dir",
          children: {
            sirius: {
              type: "dir",
              children: {
                "notice.txt": {
                  type: "file",
                  content: "【システム通知】\n外部中継ノード 203.0.113.99 への資金送金ログは /vault に格納済み。\n※クライアント（@ghost_buyer）の正体に関する記録を含む。"
                }
              }
            }
          }
        },
        vault: {
          type: "dir",
          children: {
            "puppet_master_log.dat": {
              type: "file",
              content: "=== CLASSIFIED: OPERATION PUPPET ===\n[概要] 世論操作AIの真のスポンサーは匿名シンジケート『VOID』。\n[中継IP] 203.0.113.99\n[認証ハッシュ] 77E4-OMEGA-9912\n===================================="
            }
          }
        }
      }
    }
  },

  "203.0.113.99": {
    hostname: "void-syndicate-core",
    user: "architect",
    home: "/root",
    locked: true,
    requiredHash: "77E4-OMEGA-9912",
    security: "Zero-Trust Quantum Vault",
    ports: ["22/tcp (Quantum-SSH)", "9001/tcp (Tor-Relay)"],
    desc: "情報ブローカー組織『VOID』最深部サーバー",
    fs: {
      type: "dir",
      children: {
        root: {
          type: "dir",
          children: {
            "readme_architect.txt": {
              type: "file",
              content: "我々が収集した全政治家・企業の弱みリストは /core/syndicate_ledger.dat に保管されている。\nこれを売れば一生遊んで暮らせるが、公開すれば世界がひっくり返るだろう。"
            }
          }
        },
        core: {
          type: "dir",
          children: {
            "syndicate_ledger.dat": {
              type: "file",
              content: "=== VOID SYNDICATE MASTER LEDGER ===\n[機密レベル] OMEGA-BLACK\n[内容] 政財界トップ42名の不正資金ルートおよび情報操作の全記録。\n[認証ハッシュ] 0000-VOID-APEX\n======================================"
            }
          }
        }
      }
    }
  }
};
};
