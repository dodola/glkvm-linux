#!/usr/bin/env bash
# [INPUT]: depends on npm's Electron amd64 distribution, dpkg-deb and project sources
# [OUTPUT]: provides glkvm-linux_<version>_amd64.deb
# [POS]: 组装桌面启动入口、应用资源与沙箱运行时。
# [PROTOCOL]: Update this header on change, then check AGENTS.md
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(node -p 'process.platform + "/" + process.arch')" != linux/x64 ]]; then
  echo '请在 amd64 Linux 上构建此安装包。' >&2
  exit 1
fi
output_dir="$(realpath -m "${1:-dist}")"
mkdir -p "$output_dir"
node_modules/.bin/install-electron
electron_dir="$(dirname "$(node -p 'require("electron")')")"
version="$(node -p 'require("./package.json").version')"
stage="$(mktemp -d)"
trap 'rm -rf -- "$stage"' EXIT
chmod 0755 "$stage"
lib_dir="$stage/usr/lib/glkvm-linux"
app_dir="$lib_dir/resources/app"
install -d "$stage/DEBIAN" "$stage/usr/bin" "$app_dir"
cp -a "$electron_dir/." "$lib_dir/"
rm -f "$lib_dir/resources/default_app.asar"
mv "$lib_dir/electron" "$lib_dir/glkvm-linux"
chmod 4755 "$lib_dir/chrome-sandbox"
install -Dm0644 package.json "$app_dir/package.json"
for file in app/*.cjs ui/*.html ui/*.css ui/*.js ui/icon.png; do
  install -Dm0644 "$file" "$app_dir/$file"
done
ln -s ../lib/glkvm-linux/glkvm-linux "$stage/usr/bin/glkvm-linux"
install -Dm0644 packaging/glkvm-linux.desktop "$stage/usr/share/applications/glkvm-linux.desktop"
install -Dm0644 ui/icon.png "$stage/usr/share/icons/hicolor/256x256/apps/glkvm-linux.png"
install -Dm0644 README.md "$stage/usr/share/doc/glkvm-linux/README.md"
cat > "$stage/DEBIAN/control" <<EOF_CONTROL
Package: glkvm-linux
Version: $version
Architecture: amd64
Section: net
Priority: optional
Maintainer: GLKVM Linux project <maintainer@localhost>
Depends: libc6 (>= 2.34), libgtk-3-0t64 | libgtk-3-0, libasound2t64 | libasound2, libatk-bridge2.0-0t64 | libatk-bridge2.0-0, libatk1.0-0t64 | libatk1.0-0, libatspi2.0-0t64 | libatspi2.0-0, libcups2t64 | libcups2, libglib2.0-0t64 | libglib2.0-0, libgbm1, libnss3, libnspr4, libdbus-1-3, libx11-6, libxcomposite1, libxdamage1, libxext6, libxfixes3, libxrandr2, libxcb1, libxkbcommon0, libudev1
Recommends: avahi-utils, libnss-mdns, fonts-noto-cjk, xdg-utils
Description: Linux desktop client for GL.iNet KVM
 Manage LAN connections and open the official device and cloud consoles.
EOF_CONTROL
dpkg-deb --root-owner-group -Zxz -z2 --build "$stage" "$output_dir/glkvm-linux_${version}_amd64.deb"
