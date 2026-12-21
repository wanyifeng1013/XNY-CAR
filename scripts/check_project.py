"""小程序工程的本地静态自检（不依赖微信开发者工具）。

用法：
    python scripts/check_project.py

检查项：
1. 所有 JSON 能严格解析
2. app.json 声明的每个页面都有 .js / .json / .wxml / .wxss
3. tabBar 的 pagePath 已在 pages 中声明、图标文件存在且尺寸合规
4. 所有 .js 通过 node --check 语法检查
5. WXML 中不出现小程序模板不支持的写法（?. / ?? / 箭头函数）
6. require 的相对路径和 page json 的 usingComponents 指向的文件存在
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "app"

errors = []
warnings = []


def fail(msg):
    errors.append(msg)


def check_json():
    for path in sorted(APP.rglob("*.json")):
        if "node_modules" in path.parts or "miniprogram_npm" in path.parts:
            continue
        try:
            json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:  # noqa: BLE001
            fail(f"JSON 解析失败 {path.relative_to(ROOT)}: {exc}")


def check_pages():
    app_json = json.loads((APP / "app.json").read_text(encoding="utf-8"))
    pages = app_json.get("pages") or []
    if not pages:
        fail("app.json pages 为空")
    if app_json.get("lazyCodeLoading") != "requiredComponents":
        fail("app.json 缺少 lazyCodeLoading: requiredComponents")
    for page in pages:
        for ext in (".js", ".json", ".wxml", ".wxss"):
            p = APP / (page + ext)
            if not p.exists():
                fail(f"页面文件缺失: {page}{ext}")
    tab = app_json.get("tabBar") or {}
    for item in tab.get("list", []):
        if item.get("pagePath") not in pages:
            fail(f"tabBar pagePath 未在 pages 中声明: {item.get('pagePath')}")
        for key in ("iconPath", "selectedIconPath"):
            rel = item.get(key)
            if not rel:
                continue
            icon = APP / rel
            if not icon.exists():
                fail(f"tabBar 图标不存在: {rel}")
            elif icon.stat().st_size > 40 * 1024:
                fail(f"tabBar 图标超过 40KB: {rel}")
    # 非 tab 页面不应出现在 tabBar 里，没有强制要求
    return pages


def check_js():
    for path in sorted(APP.rglob("*.js")):
        if "node_modules" in path.parts or "miniprogram_npm" in path.parts:
            continue
        result = subprocess.run(
            ["node", "--check", str(path)],
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            fail(f"JS 语法错误 {path.relative_to(ROOT)}: {result.stderr.strip()[:300]}")


def check_wxml():
    for path in sorted(APP.rglob("*.wxml")):
        text = path.read_text(encoding="utf-8")
        for token in ("?.", "??", "=>"):
            if token in text:
                fail(f"WXML 含不支持的写法 {token}: {path.relative_to(ROOT)}")
        # mustache 里出现函数调用
        for expr in re.findall(r"\{\{(.*?)\}\}", text, flags=re.S):
            if re.search(r"[A-Za-z_$]\s*\(", expr):
                fail(f"WXML 表达式含函数调用: {path.relative_to(ROOT)} -> {{{{ {expr.strip()} }}}}")


def check_requires():
    for path in sorted(APP.rglob("*.js")):
        if "node_modules" in path.parts or "miniprogram_npm" in path.parts:
            continue
        text = path.read_text(encoding="utf-8")
        for rel in re.findall(r"require\(['\"](\.[^'\"]+)['\"]\)", text):
            target = (path.parent / rel).resolve()
            if not (target.with_suffix(".js").exists() or target.exists()):
                fail(f"require 路径不存在: {path.relative_to(ROOT)} -> {rel}")


def check_components():
    for path in sorted(APP.rglob("*.json")):
        if "node_modules" in path.parts or "miniprogram_npm" in path.parts:
            continue
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            continue
        comps = data.get("usingComponents") or {}
        for name, rel in comps.items():
            base = APP / rel.lstrip("/")
            if not (base.with_suffix(".js").exists() or (base / "index.js").exists()):
                fail(f"组件不存在: {path.relative_to(ROOT)} -> {name}: {rel}")


def check_package_size():
    total = 0
    for path in APP.rglob("*"):
        if path.is_file() and "node_modules" not in path.parts and ".workbuddy" not in path.parts:
            total += path.stat().st_size
    if total > 2 * 1024 * 1024:
        warnings.append(f"小程序源码目录总大小 {total / 1024:.0f}KB，接近或超过主包 2MB 限制")
    print(f"源码目录大小: {total / 1024:.1f} KB")


def main():
    check_json()
    pages = check_pages()
    check_js()
    check_wxml()
    check_requires()
    check_components()
    check_package_size()

    for w in warnings:
        print("[warn]", w)
    if errors:
        print(f"\n发现 {len(errors)} 个问题:")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    print(f"检查通过：{len(pages)} 个页面，0 个错误")


if __name__ == "__main__":
    main()
