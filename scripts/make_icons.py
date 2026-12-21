"""生成小程序 tabBar 图标（81x81 PNG，透明背景，线条风格）。

用法：
    python scripts/make_icons.py

输出到 app/assets/tab/ 下：home / truck / chat / grid 四组，
每组包含普通态（灰）与选中态（绿）。
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "app" / "assets" / "tab"
SIZE = 81
SCALE = 4  # 先按 324 绘制再缩小，抗锯齿
GRAY = (141, 153, 149, 255)
GREEN = (14, 124, 102, 255)


def new_canvas():
    img = Image.new("RGBA", (SIZE * SCALE, SIZE * SCALE), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def stroke(draw, points, color, width):
    """带圆头端点的折线。"""
    w = width * SCALE
    draw.line([(x * SCALE, y * SCALE) for x, y in points], fill=color, width=w, joint="curve")
    r = w // 2
    for x, y in (points[0], points[-1]):
        draw.ellipse([x * SCALE - r, y * SCALE - r, x * SCALE + r, y * SCALE + r], fill=color)
    for x, y in points[1:-1]:
        draw.ellipse([x * SCALE - r, y * SCALE - r, x * SCALE + r, y * SCALE + r], fill=color)


def circle(draw, cx, cy, r, color, fill=False, width=0):
    box = [(cx - r) * SCALE, (cy - r) * SCALE, (cx + r) * SCALE, (cy + r) * SCALE]
    if fill:
        draw.ellipse(box, fill=color)
    else:
        draw.ellipse(box, outline=color, width=width * SCALE)


def round_rect(draw, x1, y1, x2, y2, radius, color, fill=False, width=0):
    box = [x1 * SCALE, y1 * SCALE, x2 * SCALE, y2 * SCALE]
    if fill:
        draw.rounded_rectangle(box, radius=radius * SCALE, fill=color)
    else:
        draw.rounded_rectangle(box, radius=radius * SCALE, outline=color, width=width * SCALE)


def draw_home(draw, color):
    stroke(draw, [(18, 38), (40.5, 19), (63, 38)], color, 6)
    stroke(draw, [(24, 36), (24, 62), (57, 62), (57, 36)], color, 6)


def draw_truck(draw, color):
    stroke(draw, [(10, 24), (10, 52), (22, 52)], color, 6)  # 车厢左侧竖线
    stroke(draw, [(10, 24), (49, 24), (49, 52)], color, 6)  # 车厢顶与右侧
    stroke(draw, [(10, 52), (49, 52)], color, 6)  # 车厢底
    stroke(draw, [(49, 33), (61, 33), (71, 43), (71, 52), (58, 52)], color, 6)  # 车头
    circle(draw, 25, 56, 7, color, width=5)  # 后轮
    circle(draw, 58, 56, 7, color, width=5)  # 前轮


def draw_chat(draw, color):
    round_rect(draw, 12, 14, 69, 54, 12, color, width=6)
    stroke(draw, [(24, 54), (22, 68), (38, 54)], color, 6)
    for cx in (30, 40.5, 51):
        circle(draw, cx, 34, 3.2, color, fill=True)


def draw_grid(draw, color):
    for x1, y1 in ((15, 15), (44, 15), (15, 44), (44, 44)):
        round_rect(draw, x1, y1, x1 + 22, y1 + 22, 6, color, width=6)


DRAWERS = {
    "home": draw_home,
    "truck": draw_truck,
    "chat": draw_chat,
    "grid": draw_grid,
}


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, fn in DRAWERS.items():
        for suffix, color in (("", GRAY), ("-active", GREEN)):
            img, draw = new_canvas()
            fn(draw, color)
            small = img.resize((SIZE, SIZE), Image.LANCZOS)
            small.save(OUT_DIR / f"{name}{suffix}.png")
    print("icons written to", OUT_DIR)


if __name__ == "__main__":
    main()
