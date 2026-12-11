#!/bin/bash
cd "$(dirname "$0")" || exit 1
clear
printf '\n  Mac 2K屏 1080p HiDPI配置工具\n\n'
printf '  1. 为外接显示器安装 1920 × 1080 HiDPI\n  2. 查看显示器配置状态\n  3. 撤销本工具安装的配置\n  4. 退出\n\n'
read -r -p '请选择 1、2、3 或 4：' choice
case "$choice" in
  1) printf '\n安装需要管理员密码，输入时屏幕不会显示字符。\n'; /usr/bin/sudo /bin/bash ./hidpi.sh install ; result=$? ;;
  2) /bin/bash ./hidpi.sh status ; result=$? ;;
  3) printf '\n撤销需要管理员密码，输入时屏幕不会显示字符。\n'; /usr/bin/sudo /bin/bash ./hidpi.sh remove ; result=$? ;;
  4) exit 0 ;;
  *) printf '\n无效选项。\n'; result=1 ;;
esac
if [ "$result" -ne 0 ]; then printf '\n操作未完成（状态码 %s）。请查看上方提示。\n' "$result"; fi
printf '\n按回车键关闭窗口。'
read -r
exit "$result"
