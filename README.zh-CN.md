# SiYuan Raindrop

将 Raindrop.io 书签导入并同步到 SiYuan。

## 当前功能

* 个人 API 令牌验证。
* 完整、增量、单项同步命令。
* 每个书签创建一个 SiYuan 文档。
* 通过 `raindrop_id` 去重。
* 写入 URL、类型、标签、集合、创建时间、更新时间、高亮属性。
* 可配置标题和正文模板。
* Dock 浏览器支持搜索、刷新、导入。
* 归档、正文提取、附件、封面开关默认关闭。

## 开发

```bash
pnpm i
pnpm run dev
pnpm run build
pnpm run format:check
```

## 说明

令牌只存储在本地插件设置中。SiYuan 写入通过内核 API 完成，不直接写入 SiYuan data。
