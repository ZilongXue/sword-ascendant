# Sword Ascendant 御剑登仙

像素风修仙割草游戏（Survivors-like / bullet heaven）。走位、普攻连击、闪避反击，功法自动释放，吸收灵气升级三选一，自由拼出剑修、雷法、火法、体修、阵符的流派组合，看你能飞升到第几重天。

**在线试玩：** https://game.hizilo.com

在 Android 手机上用 Chrome 打开，菜单里选「添加到主屏幕」，就能像 App 一样全屏玩，支持离线。

## 操作

- 手机：按住屏幕任意位置拖动走位；右下角「攻」按住连击、拖动它瞄准，「闪」闪避，「神通」放大招，「自动」切换自动普攻
- 电脑：WASD 或方向键移动，J 或鼠标左键普攻（左键朝指针方向打），K / Shift / 鼠标右键闪避，空格放神通，Q 切换自动普攻，Esc 暂停，升级时按 1/2/3 选择、R 重修
- 语言：默认跟随浏览器（中文系统显示中文，其余显示英文），开始界面左上角或「设置」里可切换中文 / English，选择会记住

### 加文字时

界面文字都就地写中英两份：`L('中文', 'English')`（`src/i18n.ts`）；`index.html` 里的静态文字把英文写在 `data-en` 上。切换语言会刷新页面，所以数据表里的名字也可以直接用 `L()`。

## 现在有什么

- 7 个功法：御剑术、剑气斩、掌心雷、引雷符、三昧火、火莲、金刚拳
- 普攻：每个角色一套三连击，第三击是重击。手动出招伤害 +60%，近战会朝目标踏出一步，并能斩落挥击范围内的弹幕；也可以切成自动。功法不受影响，一直自动释放
- 闪避：冲出一小段，途中打不到（天罚除外），可存 2 次，每 4 秒回一次（风行诀更快）。闪避后立刻出手是冲刺斩；弹幕、落点或冲撞临身的一刻闪开算完美闪避：妖怪变慢 0.8 秒，神通 +5，3 秒内下一击变成一圈反击。数值都在 `src/game/combat.ts`
- 8 个心法，流派共鸣（2/4/6 个标签激活），3 个双修组合（雷剑、雷火、剑体）
- 无上限等级和境界，每 10 级突破大境界；怪物强度随时间无限增长
- 精英怪与宝箱、每 5 分钟一个 Boss、神通大招、回春丹和聚灵珠
- 夺取神通：斩杀 Boss 后可夺其绝招（血河倒卷、狐火环、九天雷暴、山崩地裂），自动施放，最多 2 门，再夺同一招则升级；精英有几率掉落词缀精魄（护盾、分裂、狂暴、迅捷、抗性），拾取后夺为被动，最多 2 种。槽满时可替换或放弃换灵石。联机时两人各夺各的
- 插旗布阵（阵旗功法）：走过的路上自动插旗，绕一圈回到旧旗旁就成阵。圈的大小决定阵型：小圈杀阵（阵中剑雨）、中圈困阵（妖怪减速 60%）、大圈聚灵阵（阵中斩妖灵气翻倍）；同一阵型里圈越小威力越高。双人时一人走到队友的旗旁、队友也回到自己的旗旁，两条旗链合成合围大阵。阵旗满级 + 龟息功可觉醒「周天星斗大阵」，三阵合一
- 试炼（开始界面直接进，单人）：在擂台结界里打，不捡灵气，靠过关奖励成长。流程和数值在 `src/game/trial.ts`
  - 登仙塔：一层一个规则（清剿、采灵、避劫、斗精英、封功、夜行，每 5 层一个 Boss），过关后从三扇门里选下一层的规则和奖励，「凶门」更难但给道果；一次没受伤多选一门功法。记录最高层数，首次登上 5、10、15…… 层有灵石
  - 斩仙台：七个 Boss 连战，每战之间歇 15 秒，只计战斗用时，记录最佳用时

## 双人联机

开始界面点「双人联机」：一人「创建房间」得到 4 位房间码，另一人在自己手机上输入房间码加入，房主点「开始同修」。

- 境界和灵气共享；每次升级两人各自三选一，构筑各管各的，两人都选完才继续
- 怪物血量 ×1.7、刷怪 ×1.4；每只怪追离它最近的人
- 气血归零先消耗宗门续命，没有续命就倒地，队友站旁边 3 秒可扶起；两人都倒下才结束
- 掉线后用同一个房间码重新加入即可回到这一局；联机局不做本地存档
- 灵石各自结算到自己手机的宗门

实现：房主的浏览器跑完整游戏，队友只上传摇杆输入、接收画面快照（约每秒 15 次，增量编码），自己的角色在本地预测移动。`server/` 是一个 Cloudflare Worker + Durable Object，只负责按房间码配对两个 WebSocket 并原样转发消息。

### 部署（game.hizilo.com）

国内访问 github.io 和 workers.dev 都不稳定，所以游戏和联机服务都放在 Cloudflare 上的同一个 Worker（`server/`）里：

- https://game.hizilo.com ：游戏网页（`VITE_BASE=/` 构建的 `dist/`）
- wss://coop.hizilo.com ：联机房间（`/room/<房间码>`），地址写在 `src/game/net.ts` 的 `DEFAULT_SERVER`

旧地址 https://zilongxue.github.io/sword-ascendant/ 打开后会自动跳到 game.hizilo.com，并把宗门、最佳记录、局内存档一起带过去（只在新地址的进度比旧的少时才导入）。旧地址加 `?stay` 可以不跳。

推送到 `main` 后，`.github/workflows/deploy-coop.yml` 会自动构建并部署，需要仓库 secrets `CLOUDFLARE_API_TOKEN`（用「Edit Cloudflare Workers」模板创建）和 `CLOUDFLARE_ACCOUNT_ID`。手动部署：

```bash
VITE_BASE=/ npm run build
cd server && npm install && npx wrangler deploy
```

本地联调：先 `VITE_BASE=/ npm run build`，再 `cd server && npx wrangler dev` 起在 8787 端口，游戏地址加 `?server=http://localhost:8787`，开两个浏览器窗口即可。

## 开发

```bash
npm install
npm run dev        # 本地开发，手机和电脑在同一 Wi-Fi 下可以用局域网地址访问
npm run build      # 类型检查并打包到 dist/
npm run icons      # 从像素图重新生成 PWA 图标
```

技术栈：TypeScript、Phaser 3、Vite、vite-plugin-pwa。推送到 `main` 后由 GitHub Actions 自动部署到 GitHub Pages。

所有像素图都在 `src/game/art.ts` 里用文本定义，游戏内容（功法、心法、流派、怪物）在 `src/game/data.ts`。

测试用：地址后加 `?debug` 不掉血且灵气 5 倍，加 `?debug&t=280` 从第 280 秒开始。

## 版权

版权所有，详见 [LICENSE](LICENSE)。

### 性能诊断与上报

设置里打开「性能诊断」后，左上角会显示帧率和耗时。打开期间每 30 秒还会把一份性能报告 POST 到 `coop.hizilo.com/telemetry`，切到后台时也会补发一次。报告里有 FPS、各段耗时、物体数量、机型 UA、显卡、特效设置、降级档位、联机 RTT 和快照间隔，每份约 3KB。报告里没有 IP，也没有账号，只带一个随机的设备编号（设置里能看到，复制日志时也会带上）和一个随机的会话编号。服务端用 Durable Object 的 SQLite 存储，每个设备最多 10 秒一份、10 分钟 40 份，单份不超过 24KB，保留 30 天。

查看数据需要先设置一次读取密钥：

```bash
cd server && npx wrangler secret put TELEMETRY_KEY   # 输入一个随机长字符串
```

然后：

```bash
K=你的密钥
# 最近上报过的设备：编号、报告数、UA、显卡、平均 FPS
curl -s -H "authorization: Bearer $K" https://coop.hizilo.com/telemetry/devices | jq
# 某台设备最近 20 份报告（rows 每行：t fps 最低 逻辑 场景 绘制 渲染 [ck 里的计数] rtt 快照 最大 KB/s）
curl -s -H "authorization: Bearer $K" "https://coop.hizilo.com/telemetry?dev=设备编号&limit=20" | jq
```

参数：`dev`、`sid`（会话）、`since`（毫秒时间戳）、`limit`（最多 500）。
