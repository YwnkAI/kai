# mac-2k-hidpi

适用于 macOS（Apple Silicon / Intel）的外接 2K 显示器 **1920 × 1080 HiDPI** 快捷配置工具。通过向 `/Library/Displays/Contents/Resources/Overrides/` 写入显示器分辨率覆盖配置（`3840 × 2160` HiDPI 缩放档位），让外接 2K 屏在系统设置中开启更清晰的 1080p HiDPI 字体与界面渲染。

## 文件说明

- `Mac2k屏1080pHiDPI配置工具-双击运行.command`：双击启动菜单（支持安装、查看状态、卸载）。
- `hidpi.sh`：核心脚本，负责识别外接显示器 `VendorID` / `ProductID` 并读写系统 Overrides 配置。

## 使用方法

1. 下载本目录全部文件到同一文件夹（保持 `.command` 与 `hidpi.sh` 在同一目录）。
2. 双击 `Mac2k屏1080pHiDPI配置工具-双击运行.command`（如首次运行提示没有执行权限，可在终端执行 `chmod +x Mac2k屏1080pHiDPI配置工具-双击运行.command hidpi.sh`）。
3. 按菜单提示输入 `1` 并输入开机密码（输入时屏幕不会显示字符），完成后**重启 Mac 或重新插拔显示器**。
4. 打开「系统设置 → 显示器」，即可选择 `1920 × 1080`（HiDPI）。

也可以直接在终端运行：

```bash
# 查看当前外接显示器与配置状态
bash ./hidpi.sh status

# 安装 1080p HiDPI 配置
sudo bash ./hidpi.sh install

# 撤销本工具安装的配置
sudo bash ./hidpi.sh remove
```

## 注意事项

- 写入与删除 `/Library/Displays/Contents/Resources/Overrides/` 需要管理员权限（`sudo`）。
- 如目标显示器原本已有自定义配置文件，安装前会自动备份为 `.bak`，执行 `remove` 时会优先恢复原备份。
- 仅针对外接显示器生效，会自动跳过 Apple 内置屏幕（`VendorID: 1552`）。
