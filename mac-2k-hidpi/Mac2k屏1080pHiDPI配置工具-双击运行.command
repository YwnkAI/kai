#!/bin/bash
set -u

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SCRIPT_PATH="${SCRIPT_DIR}/$(basename "$0")"
OVERRIDES_DIR="/Library/Displays/Contents/Resources/Overrides"
SCALE_DATA_1080P_HIDPI="AAAPAAAACHAAAAAB"

xml_escape() {
  local s="$1"
  s="${s//&/&amp;}"
  s="${s//</&lt;}"
  s="${s//>/&gt;}"
  s="${s//\"/&quot;}"
  s="${s//\'/&apos;}"
  printf '%s' "$s"
}

detect_displays() {
  local found=""

  found="$(/usr/sbin/ioreg -lw0 -r -c AppleCLCD2 2>/dev/null | /usr/bin/awk '
    /"DisplayAttributes"[[:space:]]*=/ {
      vid = ""; pid = ""; name = ""; nw = ""; nh = "";
      if (match($0, /"LegacyManufacturerID"=[0-9]+/)) {
        vid = substr($0, RSTART + 23, RLENGTH - 23);
      }
      if (match($0, /"ProductAttributes"=\{[^}]*"ProductID"=[0-9]+/)) {
        seg = substr($0, RSTART, RLENGTH);
        if (match(seg, /"ProductID"=[0-9]+/)) {
          pid = substr(seg, RSTART + 12, RLENGTH - 12);
        }
      }
      if (match($0, /"ProductName"="[^"]*"/)) {
        name = substr($0, RSTART + 15, RLENGTH - 16);
      }
      if (match($0, /"NativeFormatHorizontalPixels"=[0-9]+/)) {
        nw = substr($0, RSTART + 31, RLENGTH - 31);
      }
      if (match($0, /"NativeFormatVerticalPixels"=[0-9]+/)) {
        nh = substr($0, RSTART + 29, RLENGTH - 29);
      }
      if (vid != "" && pid != "" && vid != "1552") {
        if (name == "") name = "External Display";
        gsub(/\|/, " ", name);
        key = vid ":" pid;
        if (!(key in seen)) {
          seen[key] = 1;
          res = (nw != "" && nh != "") ? (nw "x" nh) : "unknown";
          printf "%s|%s|%s|%s\n", vid, pid, name, res;
        }
      }
    }
  ')"

  if [ -z "$found" ]; then
    found="$(/usr/sbin/ioreg -lw0 -r -c IODisplayConnect 2>/dev/null | /usr/bin/awk '
      /\+-o / {
        if (vid != "" && pid != "" && vid != "1552") {
          if (name == "") name = "External Display";
          gsub(/\|/, " ", name);
          key = vid ":" pid;
          if (!(key in seen)) {
            seen[key] = 1;
            printf "%s|%s|%s|unknown\n", vid, pid, name;
          }
        }
        vid = ""; pid = ""; name = "";
      }
      /"DisplayVendorID"[[:space:]]*=[[:space:]]*[0-9]+/ {
        if (match($0, /[0-9]+$/)) vid = substr($0, RSTART, RLENGTH);
      }
      /"DisplayProductID"[[:space:]]*=[[:space:]]*[0-9]+/ {
        if (match($0, /[0-9]+$/)) pid = substr($0, RSTART, RLENGTH);
      }
      /"DisplayProductName"/ && match($0, /"[^"]+"[[:space:]]*\}/) {
        seg = substr($0, RSTART + 1, RLENGTH - 2);
        sub(/"[[:space:]]*$/, "", seg);
        if (seg != "") name = seg;
      }
      END {
        if (vid != "" && pid != "" && vid != "1552") {
          if (name == "") name = "External Display";
          gsub(/\|/, " ", name);
          key = vid ":" pid;
          if (!(key in seen)) {
            printf "%s|%s|%s|unknown\n", vid, pid, name;
          }
        }
      }
    ')"
  fi

  printf '%s' "$found"
}

write_override_plist() {
  local vid="$1"
  local pid="$2"
  local name="$3"
  local vhex phex dir file tmp escaped_name

  vhex="$(printf '%x' "$vid")"
  phex="$(printf '%x' "$pid")"
  dir="${OVERRIDES_DIR}/DisplayVendorID-${vhex}"
  file="${dir}/DisplayProductID-${phex}"
  escaped_name="$(xml_escape "$name")"

  /bin/mkdir -p "$dir" || return 1

  if [ -f "$file" ] && [ ! -f "${file}.bak" ]; then
    if ! /usr/bin/grep -q "$SCALE_DATA_1080P_HIDPI" "$file" 2>/dev/null; then
      /bin/cp "$file" "${file}.bak" || return 1
    fi
  fi

  tmp="$(/usr/bin/mktemp "${TMPDIR:-/tmp}/hidpi-plist.XXXXXX")" || return 1
  /bin/cat > "$tmp" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>DisplayVendorID</key>
  <integer>${vid}</integer>
  <key>DisplayProductID</key>
  <integer>${pid}</integer>
  <key>DisplayProductName</key>
  <string>${escaped_name}</string>
  <key>scale-resolutions</key>
  <array>
    <data>${SCALE_DATA_1080P_HIDPI}</data>
  </array>
</dict>
</plist>
EOF

  if ! /usr/bin/plutil -lint "$tmp" >/dev/null 2>&1; then
    /bin/rm -f "$tmp"
    printf '生成的 plist 校验失败。\n' >&2
    return 1
  fi

  /bin/mv "$tmp" "$file" || {
    /bin/rm -f "$tmp"
    return 1
  }
  /bin/chmod 644 "$file"
  /usr/sbin/chown root:wheel "$dir" "$file" 2>/dev/null || true
  printf '已写入：%s\n' "$file"
  return 0
}

cmd_install() {
  if [ "$(id -u)" -ne 0 ]; then
    printf '安装需要 root 权限，请使用 sudo 运行。\n' >&2
    return 1
  fi

  local raw
  raw="$(detect_displays)"
  if [ -z "$raw" ]; then
    printf '\n未检测到外接显示器。请确认外接显示器已连接并点亮后重试。\n' >&2
    return 1
  fi

  local vids=() pids=() names=() ress=()
  local vid pid name res
  while IFS='|' read -r vid pid name res; do
    [ -z "$vid" ] && continue
    vids+=("$vid")
    pids+=("$pid")
    names+=("$name")
    ress+=("$res")
  done <<< "$raw"

  local count="${#vids[@]}"
  printf '\n检测到 %s 台外接显示器：\n' "$count"
  local i
  for ((i = 0; i < count; i++)); do
    printf '  [%d] %s（VendorID: 0x%x, ProductID: 0x%x, 原生分辨率: %s）\n' \
      "$((i + 1))" "${names[$i]}" "${vids[$i]}" "${pids[$i]}" "${ress[$i]}"
  done

  local target_indices=()
  if [ "$count" -eq 1 ]; then
    target_indices=(0)
  else
    printf '\n'
    read -r -p "请输入要配置的显示器编号（1-${count}，或输入 a 为全部安装）：" sel
    if [ "$sel" = "a" ] || [ "$sel" = "A" ]; then
      for ((i = 0; i < count; i++)); do
        target_indices+=("$i")
      done
    elif [[ "$sel" =~ ^[0-9]+$ ]] && [ "$sel" -ge 1 ] && [ "$sel" -le "$count" ]; then
      target_indices=("$((sel - 1))")
    else
      printf '无效选择。\n' >&2
      return 1
    fi
  fi

  printf '\n'
  for i in "${target_indices[@]}"; do
    write_override_plist "${vids[$i]}" "${pids[$i]}" "${names[$i]}" || return 1
  done

  printf '\n安装完成！请重启 Mac（或重新插拔外接显示器）使配置生效。\n'
  printf '生效后可在「系统设置 -> 显示器」中选择 1920 × 1080（HiDPI）。\n'
  return 0
}

cmd_status() {
  printf '\n=== 当前外接显示器 ===\n'
  local raw
  raw="$(detect_displays)"
  if [ -z "$raw" ]; then
    printf '  未检测到已连接的外接显示器。\n'
  else
    local vid pid name res vhex phex plist_path
    while IFS='|' read -r vid pid name res; do
      [ -z "$vid" ] && continue
      vhex="$(printf '%x' "$vid")"
      phex="$(printf '%x' "$pid")"
      plist_path="${OVERRIDES_DIR}/DisplayVendorID-${vhex}/DisplayProductID-${phex}"
      printf '  - %s\n' "$name"
      printf '    VendorID: %s (0x%s) | ProductID: %s (0x%s) | 原生分辨率: %s\n' \
        "$vid" "$vhex" "$pid" "$phex" "$res"
      if [ -f "$plist_path" ]; then
        printf '    配置状态: 已安装 (%s)\n' "$plist_path"
      else
        printf '    配置状态: 未安装\n'
      fi
    done <<< "$raw"
  fi

  printf '\n=== 系统 Overrides 目录已安装的配置 ===\n'
  local any=0 file
  if [ -d "$OVERRIDES_DIR" ]; then
    for file in "$OVERRIDES_DIR"/DisplayVendorID-*/DisplayProductID-*; do
      [ -e "$file" ] || continue
      case "$file" in
        *.bak) continue ;;
      esac
      any=1
      printf '  - %s\n' "$file"
    done
  fi
  if [ "$any" -eq 0 ]; then
    printf '  暂无任何自定义显示器配置。\n'
  fi
  return 0
}

cmd_remove() {
  if [ "$(id -u)" -ne 0 ]; then
    printf '撤销需要 root 权限，请使用 sudo 运行。\n' >&2
    return 1
  fi

  if [ ! -d "$OVERRIDES_DIR" ]; then
    printf '\n当前没有已安装的 HiDPI 配置文件。\n'
    return 0
  fi

  local removed=0 file dir
  for file in "$OVERRIDES_DIR"/DisplayVendorID-*/DisplayProductID-*; do
    [ -e "$file" ] || continue
    case "$file" in
      *.bak) continue ;;
    esac
    if [ -f "${file}.bak" ]; then
      /bin/mv "${file}.bak" "$file" || return 1
      printf '已恢复原备份：%s\n' "$file"
    else
      /bin/rm -f "$file" || return 1
      printf '已删除：%s\n' "$file"
    fi
    dir="$(dirname "$file")"
    /bin/rmdir "$dir" 2>/dev/null || true
    removed=$((removed + 1))
  done

  if [ "$removed" -eq 0 ]; then
    printf '\n当前没有已安装的 HiDPI 配置文件。\n'
  else
    printf '\n已撤销 %s 项配置。请重启 Mac（或重新插拔外接显示器）使更改生效。\n' "$removed"
  fi
  return 0
}

if [ "$#" -gt 0 ]; then
  case "$1" in
    install) cmd_install ;;
    status)  cmd_status ;;
    remove)  cmd_remove ;;
    *)
      printf '用法: %s [install|status|remove]\n' "$0" >&2
      exit 1
      ;;
  esac
  exit $?
fi

clear
printf '\n  Mac 2K屏 1080p HiDPI配置工具\n\n'
printf '  1. 为外接显示器安装 1920 × 1080 HiDPI\n  2. 查看显示器配置状态\n  3. 撤销本工具安装的配置\n  4. 退出\n\n'
read -r -p '请选择 1、2、3 或 4：' choice
case "$choice" in
  1) printf '\n安装需要管理员密码，输入时屏幕不会显示字符。\n'; /usr/bin/sudo /bin/bash "$SCRIPT_PATH" install ; result=$? ;;
  2) cmd_status ; result=$? ;;
  3) printf '\n撤销需要管理员密码，输入时屏幕不会显示字符。\n'; /usr/bin/sudo /bin/bash "$SCRIPT_PATH" remove ; result=$? ;;
  4) exit 0 ;;
  *) printf '\n无效选项。\n'; result=1 ;;
esac
if [ "$result" -ne 0 ]; then printf '\n操作未完成（状态码 %s）。请查看上方提示。\n' "$result"; fi
printf '\n按回车键关闭窗口。'
read -r
exit "$result"
