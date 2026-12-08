# GLKVM Linux

面向 Comet Pro（GL-RM10）的第三方 Linux 桌面客户端。设备列表和发现运行在本地。视频、键鼠及设备设置使用 GL.iNet 固件的网页控制台，功能随型号、固件和接线而定。

## 安装

在 Ubuntu/Debian 的 amd64 桌面环境打开安装包，或在安装包所在目录运行以下命令。

```bash
sudo apt install ./glkvm-linux_0.1.0_amd64.deb
```

从应用菜单启动 **GLKVM Linux**，也可以运行 `glkvm-linux`。

## 局域网

1. 让 GL-RM10 与 Linux 电脑接入同一网络。通过 HDMI 和 USB 将 GL-RM10 接到被控电脑。
2. 点击 **发现局域网设备**，找到设备后点击 **使用地址**。也可以填入 GL-RM10 触屏显示的 IP 或 `glkvm.local`。
3. 点击 **直接连接**，或保存后从设备列表连接。按固件网页提示输入设备管理员密码。
4. 在网页控制台使用视频、键鼠和设置。控制台窗口的 **会话** 菜单可刷新、返回设备列表，或在系统浏览器打开入口。

发现使用 Avahi，需要 `avahi-utils`、运行中的 `avahi-daemon` 和可通行的局域网 mDNS。手动输入 IP 同样适用于通过 Tailscale 等私有网络可达的设备。遇到 HTTPS 证书错误，请检查设备地址及证书配置。

## 官方云

1. 首次绑定时，在同一局域网打开设备网页控制台，在 **Cloud Service** 中按固件提示绑定设备。支持动态码的固件也可以在控制台生成绑定码后到官方云完成绑定。
2. 在 Linux 客户端点击 **官方云 → 中国站** 或 **国际站**，选择现有云账号所在的站点。
3. 登录 GL.iNet 云账号后打开已绑定设备，按提示输入设备管理员密码。若第三方登录要求使用浏览器，在云窗口选择 **会话 → 在系统浏览器打开入口**，再登录操作。

书签保存在 Electron 应用数据目录下的 `devices.json`，结构只存储设备名称、地址和书签 ID。登录界面及会话由设备或官方网站提供。局域网、中国站和国际站各自使用独立的网页会话。

[GL-RM10 快速指南](https://docs.gl-inet.com/kvm/en/user_guide/gl-rm10/quick_setup_guide/) · [官方云绑定与连接](https://docs.gl-inet.com/kvm/en/faq/remote_access_via_cloud/)

## 从源码运行

需要 Linux、Node.js 22.12 或更高版本和 npm。构建安装包使用 amd64 主机上的 `dpkg-deb`。

```bash
npm ci
npm start
npm run build:deb
```

安装包输出到 `dist/`。Electron 和 Chromium 的许可证随安装包运行时提供。
