# GLKVM Linux

为 GL.iNet KVM 提供 Linux 桌面设备列表和 Web 控制台。以 GL-RM10 为目标机型。

- Electron 45.6.1。开发和打包使用 Node.js 24.13.1、npm 11.8.0。
- `app/` 负责 Electron 主进程、设备发现、会话和书签。修改进程边界时读取其 AGENTS.md。
- `ui/` 提供可信本地界面。修改控件或 IPC 调用时读取其 AGENTS.md。
- `packaging/` 定义 Debian 包。修改构建、平台依赖或桌面入口时读取其 AGENTS.md。
- `package.json` 指定 Electron 入口和运行命令。`package-lock.json` 锁定开发依赖。
- `README.md` 记录使用步骤、兼容性和源码构建。
