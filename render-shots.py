#!/usr/bin/env python3
"""Rasterise recorded canvas ops (from record-shots.mjs) into screenshots/*.jpg with PIL."""
import json, math, os, re
from PIL import Image, ImageDraw, ImageFont

SS = 2  # supersample
W, H = 1280, 720
HERE = os.path.dirname(os.path.abspath(__file__))
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
REG = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
_font_cache = {}

def font(spec):
    m = re.search(r'(\d+(?:\.\d+)?)px', spec or '')
    size = int(float(m.group(1)) * SS) if m else 14 * SS
    bold = bool(re.search(r'\b(700|800|900|bold)\b', spec or ''))
    key = (size, bold)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(BOLD if bold else REG, max(8, size))
    return _font_cache[key]

def parse_color(c):
    if isinstance(c, dict):  # gradient -> handled by caller / mid stop
        stops = c.get('grad') or []
        if stops:
            return parse_color(stops[len(stops) // 2][1])
        return (128, 128, 128, 255)
    if not isinstance(c, str):
        return (0, 0, 0, 255)
    c = c.strip()
    if c.startswith('#'):
        h = c[1:]
        if len(h) == 3: h = ''.join(ch * 2 for ch in h)
        if len(h) == 6: h += 'ff'
        return tuple(int(h[i:i+2], 16) for i in (0, 2, 4, 6))
    m = re.match(r'rgba?\(([^)]+)\)', c)
    if m:
        parts = [float(x) for x in m.group(1).split(',')]
        a = int(parts[3] * 255) if len(parts) > 3 else 255
        return (int(parts[0]), int(parts[1]), int(parts[2]), a)
    return (0, 0, 0, 255)

def with_alpha(color, alpha):
    r, g, b, a = parse_color(color)
    return (r, g, b, int(a * max(0.0, min(1.0, alpha))))

def path_points(path):
    """Flatten a recorded path into polygon point lists (one per subpath)."""
    subs, cur = [], []
    for seg in path:
        t = seg['t']
        if t == 'M':
            if cur: subs.append(cur)
            cur = [tuple(seg['p'])]
        elif t == 'L':
            cur.append(tuple(seg['p']))
        elif t == 'A':
            cx, cy, r, a0, a1 = seg['cx'], seg['cy'], seg['r'], seg['a0'], seg['a1']
            steps = max(12, int(r * 1.2))
            pts = [(cx + r * math.cos(a0 + (a1 - a0) * i / steps),
                    cy + r * math.sin(a0 + (a1 - a0) * i / steps)) for i in range(steps + 1)]
            if cur and math.hypot(cur[-1][0] - pts[0][0], cur[-1][1] - pts[0][1]) > 2:
                subs.append(cur); cur = pts
            else:
                cur.extend(pts)
        elif t == 'E':
            cx, cy, rx, ry = seg['cx'], seg['cy'], seg['rx'], seg['ry']
            pts = [(cx + rx * math.cos(i / 40 * 6.283), cy + ry * math.sin(i / 40 * 6.283)) for i in range(41)]
            if cur: subs.append(cur)
            cur = pts
        elif t == 'Z':
            if cur: cur.append(cur[0])
    if cur: subs.append(cur)
    return [[(x * SS, y * SS) for x, y in sub] for sub in subs if len(sub) > 1]

def draw_gradient_rect(img, op):
    stops = op['color'].get('grad') or []
    if len(stops) < 2:
        return False
    x, y, w, h = [v * SS for v in (op['x'], op['y'], op['w'], op['h'])]
    ov = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    cols = [(o, parse_color(c)) for o, c in stops]
    rows = max(2, int(h))
    for i in range(rows):
        t = i / max(1, rows - 1)
        for j in range(len(cols) - 1):
            o0, c0 = cols[j]; o1, c1 = cols[j + 1]
            if o0 <= t <= o1:
                k = 0 if o1 == o0 else (t - o0) / (o1 - o0)
                col = tuple(int(c0[n] + (c1[n] - c0[n]) * k) for n in range(4))
                break
        else:
            col = cols[-1][1]
        d.line([(x, y + i), (x + w, y + i)], fill=col)
    img.alpha_composite(ov)
    return True

def render(name):
    ops = json.load(open(os.path.join(HERE, f'shots-{name}.json')))
    img = Image.new('RGBA', (W * SS, H * SS), (4, 16, 31, 255))
    for op in ops:
        kind = op['op']
        if kind == 'rect' and isinstance(op['color'], dict) and op['w'] > 600:
            if draw_gradient_rect(img, op):
                continue
        ov = Image.new('RGBA', img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        alpha = op.get('alpha', 1)
        if kind == 'rect':
            x, y, w, h = [v * SS for v in (op['x'], op['y'], op['w'], op['h'])]
            d.rectangle([x, y, x + w, y + h], fill=with_alpha(op['color'], alpha))
        elif kind in ('fill', 'stroke'):
            # radial gradient fill: concentric translucent circles
            if kind == 'fill' and isinstance(op['color'], dict) and op['color'].get('radial'):
                c = op['color']; stops = c.get('grad') or []
                cx, cy, r = c['cx'] * SS, c['cy'] * SS, c['r'] * SS
                base = parse_color(stops[0][1]) if stops else (255, 255, 255, 80)
                for i in range(14, 0, -1):
                    rr = r * i / 14
                    a = int(base[3] * alpha * (1 - i / 15))
                    d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(base[0], base[1], base[2], a))
            else:
                for sub in path_points(op['path']):
                    if kind == 'fill':
                        if len(sub) > 2:
                            d.polygon(sub, fill=with_alpha(op['color'], alpha))
                    else:
                        d.line(sub, fill=with_alpha(op['color'], alpha),
                               width=max(1, int(op.get('width', 1) * SS)), joint='curve')
        elif kind == 'text':
            text = ''.join(ch for ch in op['text'] if ord(ch) < 0x2500 or ch in '❄✦↷↶')
            text = text.replace('❄', '*').replace('✦', '*').replace('↷', '>').replace('↶', '<').strip()
            if not text:
                continue
            f = font(op.get('font'))
            x, y = op['x'] * SS, op['y'] * SS
            bbox = d.textbbox((0, 0), text, font=f)
            tw = bbox[2] - bbox[0]
            if op.get('align') == 'center': x -= tw / 2
            elif op.get('align') == 'right': x -= tw
            col = with_alpha(op['color'], alpha)
            if op.get('stroke'):
                d.text((x, y), text, font=f, fill=col, anchor='ls',
                       stroke_width=max(1, int(op['stroke'] * SS / 2)), stroke_fill=col)
            else:
                d.text((x, y), text, font=f, fill=col, anchor='ls')
        img.alpha_composite(ov)
    out = img.convert('RGB').resize((W, H), Image.LANCZOS)
    os.makedirs(os.path.join(HERE, 'screenshots'), exist_ok=True)
    path = os.path.join(HERE, 'screenshots', name + '.jpg')
    out.save(path, quality=86)
    print(path, os.path.getsize(path), 'bytes')

for n in ['1-start', '2-play', '3-end', '4-aim']:
    render(n)
