# app/
> L2 | Parent: ../AGENTS.md

- `main.cjs` 创建设备管理器并验证 IPC 调用窗口。协调设备存储、发现和控制台。
- `preload.cjs` 向管理器提供白名单 IPC 方法。
- `devices.cjs` 规范化 HTTP(S) 地址，验证并原子保存设备书签。
- `discovery.cjs` 通过 Avahi 查询 `_glinet._tcp`，筛选并去重 KVM 广播。
- `console.cjs` 打开隔离的浏览器窗口。控制跨源访问、权限、错误回退和快捷操作。

[PROTOCOL]: Update this header on change, then check AGENTS.md
