"""Gemini key tutorial video: papercraft in Emojify's clean look, rendered frame by frame into ffmpeg.

Run from the repo root:  python video/gemini-key/render.py
Writes static/guides/gemini-key.mp4, .webm and .jpg (the poster = the end card).
Only redacted screenshots (video/gemini-key/shots/) are used.
"""
import math
import os
import subprocess

from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS, SECONDS = 720, 1280, 30, 30
ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(ROOT, '..', '..'))
OUT = os.path.join(REPO, 'static', 'guides')

BG = (18, 18, 18)
PAPER = (250, 250, 250)
INK = (26, 26, 26)
DIM = (107, 107, 107)
SUN = (255, 207, 63)
FILL = (240, 240, 240)


def font(size, weight=600):
    f = ImageFont.truetype(os.path.join(REPO, 'static', 'fonts', 'geist-latin-wght.woff2'), size)
    f.set_variation_by_axes([weight])
    return f


F_CAP, F_H, F_BODY, F_SMALL = font(40), font(34), font(26, 500), font(22, 400)


def emoji(name, size):
    return Image.open(os.path.join(REPO, 'static', 'fluent-emoji', f'{name}.png')).convert('RGBA').resize((size, size), Image.LANCZOS)


def shot(name):
    return Image.open(os.path.join(ROOT, 'shots', name)).convert('RGBA')


# ---------- easing / timing ----------
def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease(x):  # ease-out cubic: calm, no overshoot
    x = clamp(x)
    return 1 - (1 - x) ** 3


def span(t, a, b):
    return clamp((t - a) / (b - a))


# ---------- paper pieces ----------
def rounded(size, r, fill):
    im = Image.new('RGBA', size, (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), r, fill=fill)
    return im


def shadow_of(card, blur=18, alpha=110):
    a = card.split()[3].point(lambda v: alpha if v else 0)
    sh = Image.new('RGBA', card.size, (0, 0, 0, 0))
    sh.putalpha(a)
    pad = blur * 3
    big = Image.new('RGBA', (card.width + pad * 2, card.height + pad * 2), (0, 0, 0, 0))
    big.paste(sh, (pad, pad))
    return big.filter(ImageFilter.GaussianBlur(blur)), pad


def place(frame, card, cx, cy, fold=1.0, scale=1.0):
    """Paste a card centred at (cx, cy). fold 0..1 = folds up from a hinge on its bottom edge."""
    if fold <= 0.01:
        return
    w, h = int(card.width * scale), int(card.height * scale * fold)
    if w < 2 or h < 2:
        return
    c = card.resize((w, h), Image.LANCZOS)
    # the hinge: the bottom edge stays put while the card rises
    x, y = int(cx - w / 2), int(cy + card.height * scale / 2 - h)
    # a little shading while it's still tilted
    if fold < 1:
        shade = Image.new('RGBA', c.size, (0, 0, 0, int(90 * (1 - fold))))
        shade.putalpha(Image.eval(c.split()[3], lambda v: int(v * 0.35 * (1 - fold))))
        c = Image.alpha_composite(c, shade)
    sh, pad = shadow_of(c, blur=16, alpha=int(120 * fold))
    frame.alpha_composite(sh, (x - pad, y - pad + 10))
    frame.alpha_composite(c, (x, y))


def phone(img):
    """A screenshot printed on an off-white paper phone."""
    inner_w = 440
    s = img.resize((inner_w, int(img.height * inner_w / img.width)), Image.LANCZOS)
    inner_h = min(s.height, 846)
    s = s.crop((0, 0, inner_w, inner_h))
    m = 14
    card = rounded((inner_w + 2 * m, inner_h + 2 * m), 40, PAPER)
    mask = rounded(s.size, 28, (255, 255, 255, 255)).split()[3]
    card.paste(s, (m, m), mask)
    return card, inner_w / img.width, m


def caption_card(text):
    w = int(F_CAP.getlength(text)) + 64
    card = rounded((w, 84), 22, PAPER)
    d = ImageDraw.Draw(card)
    d.text((32, 18), text, font=F_CAP, fill=INK)
    return card


def tap(frame, x, y, t):
    """A yellow paper dot: lands, then a ring spreads (calm, no bounce)."""
    if t <= 0:
        return
    d = ImageDraw.Draw(frame)
    r = 18 * ease(t / 0.25)
    if t > 0.2:
        rt = clamp((t - 0.2) / 0.7)
        rr = 18 + 30 * ease(rt)
        a = int(200 * (1 - rt))
        ring = Image.new('RGBA', frame.size, (0, 0, 0, 0))
        ImageDraw.Draw(ring).ellipse((x - rr, y - rr, x + rr, y + rr), outline=SUN + (a,), width=5)
        frame.alpha_composite(ring)
    dot = Image.new('RGBA', frame.size, (0, 0, 0, 0))
    ImageDraw.Draw(dot).ellipse((x - r, y - r, x + r, y + r), fill=SUN + (175,), outline=SUN + (255,), width=3)
    frame.alpha_composite(dot)


# ---------- the Emojify part, drawn as paper UI (our own screens, no account data) ----------
def emojify_sheet(stage):
    """stage 0: empty key field; 1: key pasted; 2: saved, the tick shows."""
    w, h = 468, 640
    card = rounded((w, h), 40, PAPER)
    d = ImageDraw.Draw(card)
    d.text((32, 34), 'Your account', font=F_H, fill=INK)
    # AI picks section band
    d.rectangle((0, 120, w, 470), fill=FILL)
    card.alpha_composite(emoji('ai', 30), (32, 146))
    d.text((72, 146), 'AI picks', font=F_SMALL, fill=DIM)
    if stage < 2:
        d.rounded_rectangle((32, 200, 320, 268), 14, fill=PAPER)
        d.text((52, 220), 'AIzaSy••••demo' if stage else 'Paste your Gemini key', font=F_BODY if stage else F_SMALL,
               fill=INK if stage else DIM)
        d.rounded_rectangle((320, 200, 436, 268), 14, fill=SUN)
        d.rectangle((320, 200, 334, 268), fill=SUN)
        d.text((350, 218), 'Save', font=F_BODY, fill=INK)
        d.text((32, 300), 'It stays on this device.', font=F_SMALL, fill=DIM)
    else:
        card.alpha_composite(emoji('check', 40), (32, 210))
        d.text((86, 214), 'Gemini key works', font=F_BODY, fill=INK)
        d.text((32, 300), 'AI picks are ready', font=F_SMALL, fill=DIM)
    d.text((32, 520), 'Preferences', font=F_SMALL, fill=DIM)
    d.rounded_rectangle((32, 566, 436, 600), 10, fill=FILL)
    return card


# ---------- scenes ----------
SHOT1, SHOT2, SHOT3 = shot('1-api-keys.png'), shot('2-create-key.png'), shot('3-key-details.png')
P1, P2, P3 = phone(SHOT1), phone(SHOT2), phone(SHOT3)
SHEETS = [emojify_sheet(i) for i in range(3)]
LOGO = emoji('keyhole', 150)
SPARK = emoji('ai', 90)
CHECK = emoji('check', 150)

# (start, end, caption)
CAPS = [
    (0.3, 3.0, 'Get a free Gemini key'),
    (3.2, 6.2, 'Open aistudio.google.com'),
    (6.4, 9.0, 'Tap Create API key'),
    (9.2, 15.0, 'Then tap Create key'),
    (15.2, 19.0, 'Copy your key'),
    (19.2, 23.0, 'In Emojify: avatar, Your account'),
    (23.2, 27.0, 'Paste it in AI picks, Save'),
    (27.2, 30.0, 'Done'),
]
CY = 560  # the phone's centre


def scene_card(frame, t, a, b, card, tilt_in=0.5, tilt_out=0.4, scale=1.0, cy=CY):
    """A card that folds up at a, and folds back down before b."""
    if t < a or t > b:
        return 0
    f = ease(span(t, a, a + tilt_in)) * (1 - ease(span(t, b - tilt_out, b)))
    place(frame, card, W // 2, cy, f, scale)
    return f


def phone_point(p, x, y, scale=1.0):
    """Screenshot pixel → frame position for a phone card at full fold."""
    card, k, m = p
    left = W / 2 - card.width * scale / 2
    top = CY - card.height * scale / 2
    return left + (m + x * k) * scale, top + (m + y * k) * scale


def intro_end(frame, t, a, b, end=False):
    f = ease(span(t, a, a + 0.6)) * (1 - ease(span(t, b - 0.4, b))) if not end else ease(span(t, a, a + 0.6))
    if f <= 0:
        return
    card = rounded((420, 420), 48, PAPER)
    card.alpha_composite(CHECK if end else LOGO, (135, 80))
    d = ImageDraw.Draw(card)
    txt = 'All set' if end else 'Emojify × Gemini'
    d.text(((420 - F_H.getlength(txt)) / 2, 290), txt, font=F_H, fill=INK)
    place(frame, card, W // 2, CY, f)
    if not end:
        # a small spark card leans in beside the logo
        place(frame, rounded((120, 120), 28, PAPER), W // 2 + 190, CY - 190, ease(span(t, a + 0.3, a + 0.9)) * (1 - ease(span(t, b - 0.4, b))))
        sp = ease(span(t, a + 0.5, a + 1.0)) * (1 - ease(span(t, b - 0.4, b)))
        if sp > 0.6:
            frame.alpha_composite(SPARK, (W // 2 + 190 - 45, CY - 190 - 45))


def frame_at(i):
    t = i / FPS
    frame = Image.new('RGBA', (W, H), BG + (255,))

    intro_end(frame, t, 0.0, 3.0)
    # AI Studio
    if scene_card(frame, t, 3.0, 9.0, P1[0]) > 0.97:
        tap(frame, *phone_point(P1, 487, 124), t - 6.6)  # "Create API key"
    if scene_card(frame, t, 9.0, 15.0, P2[0]) > 0.97:
        tap(frame, *phone_point(P2, 512, 810), t - 11.8)  # "Create key"
    if scene_card(frame, t, 15.0, 19.0, P3[0]) > 0.97:
        tap(frame, *phone_point(P3, 543, 578), t - 16.6)  # copy the key
    # Emojify
    stage = 0 if t < 23.6 else 1 if t < 25.4 else 2
    if 19.0 <= t <= 27.0:
        f = ease(span(t, 19.0, 19.5)) * (1 - ease(span(t, 26.6, 27.0)))
        place(frame, SHEETS[stage], W // 2, CY, f)
        left, top = W / 2 - 234, CY - 320
        if f > 0.97 and 21.4 < t < 23.6:
            tap(frame, left + 176, top + 234, t - 22.2)  # the key field: paste
        if f > 0.97 and 24.2 < t < 25.6:
            tap(frame, left + 378, top + 234, t - 24.6)  # Save
    intro_end(frame, t, 27.0, 30.0, end=True)
    # the last 0.5 s fades into the first frame, so the loop is seamless
    if t > 29.5:
        frame = Image.blend(frame, frame_start, ease(span(t, 29.5, 30.0)))

    for a, b, text in CAPS:
        f = ease(span(t, a, a + 0.4)) * (1 - ease(span(t, b - 0.3, b)))
        if f > 0:
            place(frame, caption_card(text), W // 2, 1110, f)
    return frame.convert('RGB')


frame_start = Image.new('RGBA', (W, H), BG + (255,))


def main():
    os.makedirs(OUT, exist_ok=True)
    mp4 = os.path.join(OUT, 'gemini-key.mp4')
    enc = subprocess.Popen(
        ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
         '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4],
        stdin=subprocess.PIPE)
    poster = None
    for i in range(FPS * SECONDS):
        im = frame_at(i)
        if i == int(28.6 * FPS):
            poster = im
        enc.stdin.write(im.tobytes())
    enc.stdin.close()
    enc.wait()
    poster.save(os.path.join(OUT, 'gemini-key.jpg'), quality=82)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', mp4, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '42', '-row-mt', '1',
                    os.path.join(OUT, 'gemini-key.webm')], check=True)
    for n in ('mp4', 'webm', 'jpg'):
        p = os.path.join(OUT, f'gemini-key.{n}')
        print(n, round(os.path.getsize(p) / 1024), 'KB')


if __name__ == '__main__':
    main()
