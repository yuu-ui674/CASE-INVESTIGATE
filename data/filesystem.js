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
};
