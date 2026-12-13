# Sword Ascendant 御剑登仙

像素风修仙割草游戏（Survivors-like / bullet heaven）。走位，功法自动释放，吸收灵气升级三选一，自由拼出剑修、雷法、火法、体修、阵符的流派组合，看你能飞升到第几重天。

**在线试玩：** https://zilongxue.github.io/sword-ascendant/

在 Android 手机上用 Chrome 打开，菜单里选「添加到主屏幕」，就能像 App 一样全屏玩，支持离线。

## 操作

- 手机：按住屏幕任意位置拖动走位，右下角按钮放神通
- 电脑：WASD 或方向键移动，空格放神通，Esc 暂停，升级时按 1/2/3 选择、R 重修

## 现在有什么

- 7 个功法：御剑术、剑气斩、掌心雷、引雷符、三昧火、火莲、金刚拳
- 8 个心法，流派共鸣（2/4/6 个标签激活），3 个双修组合（雷剑、雷火、剑体）
- 无上限等级和境界，每 10 级突破大境界；怪物强度随时间无限增长
- 精英怪与宝箱、每 5 分钟一个 Boss、神通大招、回春丹和聚灵珠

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
