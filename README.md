# Sword Ascendant 御剑登仙

像素风修仙割草游戏（Survivors-like / bullet heaven）。走位，功法自动释放，吸收灵气升级三选一，自由拼出剑修、雷法、火法、体修、阵符的流派组合，看你能飞升到第几重天。

**在线试玩：** https://game.hizilo.com

在 Android 手机上用 Chrome 打开，菜单里选「添加到主屏幕」，就能像 App 一样全屏玩，支持离线。

## 操作

- 手机：按住屏幕任意位置拖动走位，右下角按钮放神通
- 电脑：WASD 或方向键移动，空格放神通，Esc 暂停，升级时按 1/2/3 选择、R 重修

## 现在有什么

- 7 个功法：御剑术、剑气斩、掌心雷、引雷符、三昧火、火莲、金刚拳
- 8 个心法，流派共鸣（2/4/6 个标签激活），3 个双修组合（雷剑、雷火、剑体）
- 无上限等级和境界，每 10 级突破大境界；怪物强度随时间无限增长
- 精英怪与宝箱、每 5 分钟一个 Boss、神通大招、回春丹和聚灵珠
- 夺取神通：斩杀 Boss 后可夺其绝招（血河倒卷、狐火环、九天雷暴、山崩地裂），自动施放，最多 2 门，再夺同一招则升级；精英有几率掉落词缀精魄（护盾、分裂、狂暴、迅捷、抗性），拾取后夺为被动，最多 2 种。槽满时可替换或放弃换灵石。联机时两人各夺各的
- 插旗布阵（阵旗功法）：走过的路上自动插旗，绕一圈回到旧旗旁就成阵。圈的大小决定阵型：小圈杀阵（阵中剑雨）、中圈困阵（妖怪减速 60%）、大圈聚灵阵（阵中斩妖灵气翻倍）；同一阵型里圈越小威力越高。双人时一人走到队友的旗旁、队友也回到自己的旗旁，两条旗链合成合围大阵。阵旗满级 + 龟息功可觉醒「周天星斗大阵」，三阵合一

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
