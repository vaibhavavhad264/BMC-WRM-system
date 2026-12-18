import math
import os
import shutil
import subprocess
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FFMPEG = (
    shutil.which("ffmpeg")
    or r"C:\Users\vaibh\.gemini\antigravity\brain\371b42ce-8af0-4496-96c1-3eb4223e7581\scratch\pylibs\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v9.0.2.exe"
)

ROOT = Path(r"C:\Water resource managment system\PROJECT_SHOWCASE")
SRC = ROOT / "source"
RAW = SRC / "raw_clips"
SHOTS = SRC / "screenshots"
ASSETS = SRC / "generated_assets"
ASSETS.mkdir(parents=True, exist_ok=True)

FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_SEMI = r"C:\Windows\Fonts\seguisb.ttf"
FONT_REG = r"C:\Windows\Fonts\segoeui.ttf"
FONT_LIGHT = r"C:\Windows\Fonts\segoeuil.ttf"

W, H = 1080, 1920
FPS = 30


def font(path, size):
    if not os.path.exists(path):
        path = FONT_BOLD if "b" in path else FONT_REG
    return ImageFont.truetype(path, size)


# ---------------------------------------------------------------------------
# 1. Copyright-Free Water-Inspired Ambient Background Music (116s Stereo WAV)
# ---------------------------------------------------------------------------
def generate_ambient_music(out_wav: Path, duration_s: float = 118.0, sr: int = 44100):
    print(f"Generating {duration_s}s original ambient background track -> {out_wav}")
    n_samples = int(duration_s * sr)
    t = np.linspace(0.0, duration_s, n_samples, endpoint=False, dtype=np.float32)

    # Warm Cmaj9 -> Am9 -> Fmaj9 -> G6 progression (4s per chord = 16s loop)
    chords = [
        [130.81, 196.00, 246.94, 293.66, 329.63],  # Cmaj9
        [110.00, 164.81, 246.94, 261.63, 329.63],  # Am9
        [87.31, 174.61, 220.00, 261.63, 329.63],   # Fmaj9
        [98.00, 196.00, 246.94, 293.66, 329.63],   # G6
    ]
    arp_notes = [523.25, 659.25, 587.33, 783.99, 659.25, 523.25, 440.00, 587.33]

    left = np.zeros(n_samples, dtype=np.float32)
    right = np.zeros(n_samples, dtype=np.float32)

    chord_len = 4.0
    total_chords = int(math.ceil(duration_s / chord_len))
    for ci in range(total_chords):
        start_s = ci * chord_len
        end_s = min(duration_s, (ci + 1) * chord_len)
        i0 = int(start_s * sr)
        i1 = int(end_s * sr)
        if i1 <= i0:
            continue
        lt = t[i0:i1] - start_s
        dur = end_s - start_s
        env = np.minimum(1.0, lt / 0.65) * np.minimum(1.0, np.maximum(0.0, dur - lt) / 0.75)

        notes = chords[ci % len(chords)]
        pad = np.zeros_like(lt)
        pad_r = np.zeros_like(lt)
        for ni, freq in enumerate(notes):
            detune = 1.0 + (0.0018 if ni % 2 == 0 else -0.0018)
            weight = 0.28 if ni < 2 else 0.16
            pad += weight * np.sin(2.0 * np.pi * freq * lt)
            pad_r += weight * np.sin(2.0 * np.pi * freq * detune * lt + 0.35 * ni)
            # Soft warm second harmonic
            pad += (weight * 0.18) * np.sin(2.0 * np.pi * (freq * 2.0) * lt)
            pad_r += (weight * 0.18) * np.sin(2.0 * np.pi * (freq * 2.0 * detune) * lt)

        left[i0:i1] += env * pad * 0.34
        right[i0:i1] += env * pad_r * 0.34

    # Gentle water-droplet marimba/bell pulse every 0.5s
    step_s = 0.5
    total_steps = int(duration_s / step_s)
    for si in range(total_steps):
        start_s = si * step_s
        i0 = int(start_s * sr)
        note_dur = min(1.3, duration_s - start_s)
        i1 = i0 + int(note_dur * sr)
        if i1 <= i0:
            continue
        lt = np.linspace(0.0, note_dur, i1 - i0, endpoint=False, dtype=np.float32)
        freq = arp_notes[(si + (si // 8)) % len(arp_notes)]
        pluck_env = np.minimum(1.0, lt / 0.015) * np.exp(-lt * 4.2)
        pluck = 0.11 * pluck_env * (
            np.sin(2.0 * np.pi * freq * lt) + 0.25 * np.sin(2.0 * np.pi * freq * 2.0 * lt)
        )
        pan_l = 0.62 if si % 2 == 0 else 0.38
        pan_r = 1.0 - pan_l
        left[i0:i1] += pluck * pan_l
        right[i0:i1] += pluck * pan_r

    # Subtle sub-pulse kick/heartbeat every 1.0s for modern tech momentum
    for bi in range(int(duration_s)):
        start_s = float(bi)
        i0 = int(start_s * sr)
        k_dur = min(0.28, duration_s - start_s)
        i1 = i0 + int(k_dur * sr)
        if i1 <= i0:
            continue
        lt = np.linspace(0.0, k_dur, i1 - i0, endpoint=False, dtype=np.float32)
        f_sweep = 55.0 + 70.0 * np.exp(-lt * 28.0)
        kick = 0.12 * np.sin(2.0 * np.pi * f_sweep * lt) * np.exp(-lt * 14.0)
        left[i0:i1] += kick
        right[i0:i1] += kick

    # Global fade-in (1.2s) & fade-out (3.0s) and soft limiting
    fade_in = np.minimum(1.0, t / 1.2)
    fade_out = np.minimum(1.0, np.maximum(0.0, duration_s - t) / 3.0)
    master = fade_in * fade_out
    left = np.tanh(left * master * 0.85) * 0.26
    right = np.tanh(right * master * 0.85) * 0.26

    stereo = np.stack([left, right], axis=1)
    pcm = np.clip(stereo * 32767.0, -32767, 32767).astype(np.int16)

    with wave.open(str(out_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


# ---------------------------------------------------------------------------
# 2. Shared Drawing Helpers (Brand Logo, Ocean Gradient, Rounded Cards)
# ---------------------------------------------------------------------------
def make_ocean_bg(w=W, h=H) -> Image.Image:
    y = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    x = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]

    # Deep navy (#07172E) -> Civic navy (#0B2545) -> Deep ocean (#0D3258)
    r = (7.0 + 7.0 * np.sin(y * np.pi) + 8.0 * np.exp(-((x - 0.5) ** 2 + (y - 0.25) ** 2) * 5.0))
    g = (23.0 + 28.0 * np.sin(y * np.pi * 0.9) + 34.0 * np.exp(-((x - 0.5) ** 2 + (y - 0.25) ** 2) * 4.0))
    b = (46.0 + 42.0 * np.sin(y * np.pi * 0.85) + 55.0 * np.exp(-((x - 0.5) ** 2 + (y - 0.25) ** 2) * 3.5))

    arr = np.stack(
        [np.broadcast_to(r, (h, w)), np.broadcast_to(g, (h, w)), np.broadcast_to(b, (h, w))],
        axis=2,
    )
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")


def draw_brand_logo(canvas: Image.Image, cx: int, cy: int, size: int = 128):
    # Matches client/public/favicon.svg & BrandLogo.jsx
    badge = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(badge)
    rad = int(size * 0.25)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=rad, fill=(11, 37, 69, 255), outline=(56, 189, 248, 120), width=3)

    s = size / 64.0
    # Droplet polygon approximation
    pts = []
    # Top tip (32, 10), curve down left to (15, 39.2), bottom arc to (49, 39.2), back to tip
    pts.append((32 * s, 10 * s))
    for deg in range(180, 361, 10):
        pass
    for k in range(12):
        frac = k / 11.0
        px = (32 - 17 * (frac ** 0.78)) * s
        py = (10 + 29.2 * frac) * s
        pts.append((px, py))
    for ang in range(180, -1, -12):
        rad_a = math.radians(ang)
        px = (32 + 17 * math.cos(rad_a)) * s
        py = (39.2 + 16.8 * math.sin(rad_a)) * s
        pts.append((px, py))
    for k in range(12):
        frac = k / 11.0
        px = (32 + 17 * ((1 - frac) ** 0.78)) * s
        py = (39.2 - 29.2 * frac) * s
        pts.append((px, py))

    d.polygon(pts, fill=(2, 132, 199, 95), outline=(56, 189, 248, 255))
    # Draw crisp outline thicker
    d.line(pts + [pts[0]], fill=(56, 189, 248, 255), width=max(2, int(3 * s)))

    # Wave across droplet
    wave_pts = []
    for k in range(20):
        frac = k / 19.0
        wx = (17.2 + 29.6 * frac) * s
        wy = (40.5 - 2.3 * math.sin(frac * 2.0 * math.pi)) * s
        wave_pts.append((wx, wy))
    d.line(wave_pts, fill=(6, 182, 212, 255), width=max(2, int(3.2 * s)))

    # Highlight dot
    r_dot = 3.5 * s
    d.ellipse([32 * s - r_dot, 30 * s - r_dot, 32 * s + r_dot, 30 * s + r_dot], fill=(224, 242, 254, 255))

    canvas.paste(badge, (cx - size // 2, cy - size // 2), badge)


def wrap_text(draw, text, fnt, max_w):
    words = text.split()
    lines = []
    cur = ""
    for w in words:
        test = f"{cur} {w}".strip()
        if draw.textlength(test, font=fnt) <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def draw_centered_text(draw, y, text, fnt, fill=(255, 255, 255), max_w=960, line_gap=10):
    lines = wrap_text(draw, text, fnt, max_w)
    cy = y
    for line in lines:
        tw = draw.textlength(line, font=fnt)
        draw.text(((W - tw) / 2, cy), line, font=fnt, fill=fill)
        bbox = draw.textbbox((0, 0), line, font=fnt)
        cy += (bbox[3] - bbox[1]) + line_gap
    return cy


def round_corners(img: Image.Image, radius: int) -> Image.Image:
    mask = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, img.width - 1, img.height - 1], radius=radius, fill=255)
    out = img.convert("RGBA")
    out.putalpha(mask)
    return out


# ---------------------------------------------------------------------------
# 3. Instagram Reel Cover (1080x1920)
# ---------------------------------------------------------------------------
def build_reel_cover():
    out_path = ROOT / "Instagram_Reel_Cover.png"
    print(f"Creating Instagram Reel Cover -> {out_path}")
    bg = make_ocean_bg(W, H).convert("RGBA")
    d = ImageDraw.Draw(bg)

    # Subtle radial water rings behind header
    for r in [220, 320, 420]:
        d.ellipse([W // 2 - r, 230 - r, W // 2 + r, 230 + r], outline=(56, 189, 248, 32), width=2)

    draw_brand_logo(bg, W // 2, 170, size=144)

    # Tag pill
    pill_txt = "COMPLETED & DEPLOYED · MERN + PYTHON ML"
    f_pill = font(FONT_SEMI, 23)
    pw = int(d.textlength(pill_txt, font=f_pill)) + 52
    px0 = (W - pw) // 2
    d.rounded_rectangle([px0, 275, px0 + pw, 325], radius=25, fill=(14, 165, 233, 45), outline=(56, 189, 248, 160), width=2)
    d.text((px0 + 26, 286), pill_txt, font=f_pill, fill=(186, 230, 253, 255))

    # Main Title
    f_title = font(FONT_BOLD, 60)
    y_next = draw_centered_text(d, 355, "Mumbai Water Resource", f_title, fill=(255, 255, 255), max_w=960)
    y_next = draw_centered_text(d, y_next - 2, "Management System", f_title, fill=(56, 189, 248), max_w=960)

    f_sub = font(FONT_REG, 30)
    draw_centered_text(
        d,
        y_next + 12,
        "Civic Reservoir Monitoring · Grievance Redressal · ML Estimates",
        f_sub,
        fill=(203, 213, 225, 255),
        max_w=940,
    )

    # Real Dashboard & Analytics Screenshots layered cleanly
    dash = Image.open(SHOTS / "cover_dashboard.png").convert("RGBA")
    anal = Image.open(SHOTS / "cover_analytics.png").convert("RGBA")

    # Back card: Analytics
    anal_w = 820
    anal_h = int(anal.height * (anal_w / anal.width))
    anal_resized = round_corners(anal.resize((anal_w, anal_h), Image.Resampling.LANCZOS), 26)
    # Border + shadow
    sh1 = Image.new("RGBA", (anal_w + 40, anal_h + 40), (0, 0, 0, 0))
    ImageDraw.Draw(sh1).rounded_rectangle([20, 20, anal_w + 20, anal_h + 20], radius=26, fill=(0, 0, 0, 140))
    sh1 = sh1.filter(ImageFilter.GaussianBlur(14))
    bg.paste(sh1, (190, 565), sh1)
    bg.paste(anal_resized, (210, 580), anal_resized)

    # Front card: Dashboard
    dash_w = 860
    dash_h = int(dash.height * (dash_w / dash.width))
    dash_resized = round_corners(dash.resize((dash_w, dash_h), Image.Resampling.LANCZOS), 28)
    sh2 = Image.new("RGBA", (dash_w + 48, dash_h + 48), (0, 0, 0, 0))
    ImageDraw.Draw(sh2).rounded_rectangle([24, 24, dash_w + 24, dash_h + 24], radius=28, fill=(0, 0, 0, 170))
    sh2 = sh2.filter(ImageFilter.GaussianBlur(16))
    bg.paste(sh2, (42, 955), sh2)
    bg.paste(dash_resized, (66, 974), dash_resized)

    # Crisp frame outline on front card
    d.rounded_rectangle([66, 974, 66 + dash_w, 974 + dash_h], radius=28, outline=(56, 189, 248, 170), width=3)

    # Bottom feature chips + Author bar
    d.rounded_rectangle([54, 1585, W - 54, 1845], radius=30, fill=(7, 23, 46, 230), outline=(56, 189, 248, 130), width=2)
    chips = ["3 Roles: Citizen · Officer · Admin", "EN · HI · MR", "Decision Tree + Linear Regression"]
    f_chip = font(FONT_SEMI, 26)
    draw_centered_text(d, 1618, "  ·  ".join(chips[:2]), f_chip, fill=(125, 211, 252, 255), max_w=920)
    draw_centered_text(d, 1664, chips[2] + "  ·  Open-Meteo + GridFS", f_chip, fill=(226, 232, 240, 255), max_w=920)

    f_auth = font(FONT_BOLD, 30)
    draw_centered_text(d, 1732, "Live Demo & Full Walkthrough  ·  By Vaibhav Avhad", f_auth, fill=(255, 255, 255), max_w=920)
    f_url = font(FONT_REG, 24)
    draw_centered_text(d, 1782, "bmc-wrm-sys.vercel.app   |   github.com/vaibhavavhad264/BMC-WRM-system", f_url, fill=(148, 163, 184), max_w=940)

    bg.convert("RGB").save(out_path, quality=95)


# ---------------------------------------------------------------------------
# 4. Generate Motion Cards (Intro 2.8s, Tech Stack 15s, Ending 11s)
# ---------------------------------------------------------------------------
def pipe_frames_to_mp4(frame_gen, total_frames: int, out_mp4: Path):
    cmd = [
        FFMPEG, "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}",
        "-r", str(FPS),
        "-i", "-",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-preset", "medium",
        "-crf", "18",
        str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    for idx in range(total_frames):
        img = frame_gen(idx, total_frames)
        proc.stdin.write(img.tobytes())
    proc.stdin.close()
    err = proc.stderr.read().decode("utf-8", errors="ignore")
    ret = proc.wait()
    if ret != 0:
        raise RuntimeError(f"FFmpeg frame pipe failed for {out_mp4}: {err}")
    print(f"Rendered animated segment -> {out_mp4}")


def build_intro_clip(out_mp4: Path, duration_s: float = 2.8):
    base_bg = make_ocean_bg(W, H).convert("RGBA")
    f_title = font(FONT_BOLD, 66)
    f_sub = font(FONT_REG, 32)
    f_tag = font(FONT_SEMI, 25)
    total_frames = int(round(duration_s * FPS))

    def frame(idx, n):
        t = idx / FPS
        p = min(1.0, t / 0.9)
        ease = 1.0 - (1.0 - p) ** 3
        canvas = base_bg.copy()
        d = ImageDraw.Draw(canvas)

        # Animated concentric water ripples
        for k in range(3):
            prog = ((t * 0.55) + k * 0.33) % 1.0
            rad = int(120 + prog * 280)
            alpha = int(130 * (1.0 - prog))
            d.ellipse([W // 2 - rad, 640 - rad, W // 2 + rad, 640 + rad], outline=(56, 189, 248, alpha), width=3)

        logo_y = int(640 + (1.0 - ease) * 35)
        draw_brand_logo(canvas, W // 2, logo_y, size=180)

        a_txt = int(255 * min(1.0, max(0.0, (t - 0.2) / 0.55)))
        y_off = int((1.0 - min(1.0, max(0.0, (t - 0.2) / 0.55))) * 24)
        overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)
        y1 = draw_centered_text(od, 800 + y_off, "Mumbai Water Resource", f_title, fill=(255, 255, 255, a_txt), max_w=960)
        y2 = draw_centered_text(od, y1 - 2, "Management System", f_title, fill=(56, 189, 248, a_txt), max_w=960)
        draw_centered_text(
            od,
            y2 + 28,
            "Civic Water Monitoring, Citizen Grievance & ML Analytics",
            f_sub,
            fill=(203, 213, 225, a_txt),
            max_w=900,
        )
        pill = "FULL-STACK MERN + PYTHON ML SHOWCASE"
        pw = int(od.textlength(pill, font=f_tag)) + 56
        od.rounded_rectangle(
            [(W - pw) // 2, 1140 + y_off, (W + pw) // 2, 1196 + y_off],
            radius=28,
            fill=(14, 165, 233, int(55 * a_txt / 255)),
            outline=(56, 189, 248, int(170 * a_txt / 255)),
            width=2,
        )
        od.text(((W - pw) // 2 + 28, 1152 + y_off), pill, font=f_tag, fill=(186, 230, 253, a_txt))

        return Image.alpha_composite(canvas, overlay).convert("RGB")

    pipe_frames_to_mp4(frame, total_frames, out_mp4)


def build_tech_stack_clip(out_mp4: Path, duration_s: float = 15.0):
    base_bg = make_ocean_bg(W, H).convert("RGBA")
    f_hdr = font(FONT_SEMI, 26)
    f_title = font(FONT_BOLD, 54)
    f_cat = font(FONT_BOLD, 30)
    f_items = font(FONT_REG, 27)
    f_plat = font(FONT_SEMI, 24)
    f_cap = font(FONT_BOLD, 34)

    cards = [
        (
            "FRONTEND & MAPS",
            "React.js · Tailwind CSS · Recharts · Leaflet & OpenStreetMap · i18next (EN / HI / MR)",
            "Deployed on Vercel",
            (56, 189, 248),
        ),
        (
            "BACKEND & CLOUD DATABASE",
            "Node.js · Express.js · MongoDB + GridFS Photo Storage · JWT Auth & RBAC",
            "Deployed on Render + MongoDB Atlas",
            (34, 211, 238),
        ),
        (
            "MACHINE LEARNING SERVICE",
            "Python · FastAPI · Scikit-learn (Decision Tree Classifier & Linear Regression)",
            "Deployed on Render (X-API-Key Protected)",
            (52, 211, 153),
        ),
        (
            "EXTERNAL CIVIC INTEGRATIONS",
            "Open-Meteo Weather API · Brevo Transactional Email API · Twilio SMS API",
            "Real-Time Weather & Multi-Channel Alerts",
            (125, 211, 252),
        ),
    ]

    total_frames = int(round(duration_s * FPS))

    def frame(idx, n):
        t = idx / FPS
        canvas = base_bg.copy()
        d = ImageDraw.Draw(canvas)

        # Header pill & title
        pill = "06 · TECHNOLOGY STACK & DEPLOYMENT"
        pw = int(d.textlength(pill, font=f_hdr)) + 52
        d.rounded_rectangle([(W - pw) // 2, 90, (W + pw) // 2, 142], radius=26, fill=(14, 165, 233, 55), outline=(56, 189, 248, 170), width=2)
        d.text(((W - pw) // 2 + 26, 101), pill, font=f_hdr, fill=(186, 230, 253, 255))

        draw_centered_text(d, 175, "Production Architecture", f_title, fill=(255, 255, 255), max_w=960)

        overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)

        y = 295
        for ci, (cat, items, plat, accent) in enumerate(cards):
            appear_t = 0.25 + ci * 0.65
            p = min(1.0, max(0.0, (t - appear_t) / 0.55))
            ease = 1.0 - (1.0 - p) ** 3
            a = int(255 * p)
            slide_y = int((1.0 - ease) * 32)
            cy = y + slide_y

            od.rounded_rectangle(
                [64, cy, W - 64, cy + 285],
                radius=26,
                fill=(11, 37, 69, int(225 * p)),
                outline=(accent[0], accent[1], accent[2], int(165 * p)),
                width=2,
            )
            od.rounded_rectangle([64, cy + 26, 74, cy + 259], radius=5, fill=(accent[0], accent[1], accent[2], a))
            od.text((104, cy + 28), cat, font=f_cat, fill=(accent[0], accent[1], accent[2], a))

            lines = wrap_text(od, items, f_items, 870)
            ly = cy + 82
            for ln in lines:
                od.text((104, ly), ln, font=f_items, fill=(241, 245, 249, a))
                ly += 40

            # Platform badge inside card
            pb_w = int(od.textlength(plat, font=f_plat)) + 36
            od.rounded_rectangle(
                [104, cy + 210, 104 + pb_w, cy + 254],
                radius=18,
                fill=(accent[0], accent[1], accent[2], int(40 * p)),
                outline=(accent[0], accent[1], accent[2], int(130 * p)),
                width=1,
            )
            od.text((122, cy + 219), plat, font=f_plat, fill=(224, 242, 254, a))
            y += 315

        # Bottom caption bar
        od.rounded_rectangle([42, 1690, W - 42, 1865], radius=26, fill=(5, 17, 36, 235), outline=(56, 189, 248, 120), width=2)
        draw_centered_text(
            od,
            1732,
            "React, Node.js, MongoDB & FastAPI ML deployed across Vercel, Render & Atlas",
            f_cap,
            fill=(255, 255, 255),
            max_w=930,
        )
        return Image.alpha_composite(canvas, overlay).convert("RGB")

    pipe_frames_to_mp4(frame, total_frames, out_mp4)


def build_ending_clip(out_mp4: Path, duration_s: float = 11.0):
    base_bg = make_ocean_bg(W, H).convert("RGBA")
    f_badge = font(FONT_SEMI, 26)
    f_title = font(FONT_BOLD, 60)
    f_sub = font(FONT_BOLD, 36)
    f_lbl = font(FONT_SEMI, 25)
    f_val = font(FONT_BOLD, 30)
    f_disc = font(FONT_REG, 22)

    total_frames = int(round(duration_s * FPS))

    def frame(idx, n):
        t = idx / FPS
        canvas = base_bg.copy()
        d = ImageDraw.Draw(canvas)

        for k in range(3):
            prog = ((t * 0.45) + k * 0.33) % 1.0
            rad = int(130 + prog * 300)
            alpha = int(115 * (1.0 - prog))
            d.ellipse([W // 2 - rad, 430 - rad, W // 2 + rad, 430 + rad], outline=(56, 189, 248, alpha), width=3)

        draw_brand_logo(canvas, W // 2, 430, size=170)

        p1 = min(1.0, max(0.0, t / 0.7))
        a1 = int(255 * p1)
        overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)

        pill = "PROJECT SUCCESSFULLY COMPLETED & DEPLOYED"
        pw = int(od.textlength(pill, font=f_badge)) + 52
        od.rounded_rectangle([(W - pw) // 2, 575, (W + pw) // 2, 628], radius=26, fill=(16, 185, 129, int(55 * p1)), outline=(52, 211, 153, int(190 * p1)), width=2)
        od.text(((W - pw) // 2 + 26, 586), pill, font=f_badge, fill=(167, 243, 208, a1))

        y1 = draw_centered_text(od, 675, "Mumbai Water Resource", f_title, fill=(255, 255, 255, a1), max_w=960)
        y2 = draw_centered_text(od, y1 - 2, "Management System", f_title, fill=(56, 189, 248, a1), max_w=960)

        p2 = min(1.0, max(0.0, (t - 0.5) / 0.7))
        a2 = int(255 * p2)
        draw_centered_text(od, y2 + 30, "Developed by Vaibhav Avhad", f_sub, fill=(224, 242, 254, a2), max_w=900)

        # Link cards
        p3 = min(1.0, max(0.0, (t - 1.0) / 0.7))
        a3 = int(255 * p3)
        links = [
            ("LIVE WEBSITE URL", "https://bmc-wrm-sys.vercel.app"),
            ("GITHUB REPOSITORY", "github.com/vaibhavavhad264/BMC-WRM-system"),
        ]
        ly = 1040
        for lbl, val in links:
            od.rounded_rectangle(
                [76, ly, W - 76, ly + 150],
                radius=24,
                fill=(11, 37, 69, int(225 * p3)),
                outline=(56, 189, 248, int(150 * p3)),
                width=2,
            )
            od.text((116, ly + 26), lbl, font=f_lbl, fill=(56, 189, 248, a3))
            od.text((116, ly + 72), val, font=f_val, fill=(255, 255, 255, a3))
            ly += 180

        draw_centered_text(
            od,
            1650,
            "Independent civic monitoring portfolio project · Not an official BMC portal.",
            f_disc,
            fill=(148, 163, 184, a3),
            max_w=920,
        )
        draw_centered_text(
            od,
            1695,
            "ML forecasts & shortage risk classifications are data-driven estimates.",
            f_disc,
            fill=(148, 163, 184, a3),
            max_w=920,
        )

        # Gentle fade to deep navy at very end (last 1.0s)
        out = Image.alpha_composite(canvas, overlay).convert("RGB")
        if t > duration_s - 0.9:
            fade = max(0.0, (duration_s - t) / 0.9)
            black = Image.new("RGB", (W, H), (7, 23, 46))
            out = Image.blend(black, out, fade)
        return out

    pipe_frames_to_mp4(frame, total_frames, out_mp4)


# ---------------------------------------------------------------------------
# 5. Frame Overlay Plates for Real Screen Recordings (1080x1920 RGBA)
# ---------------------------------------------------------------------------
def build_overlay_plate(section_badge: str, caption: str, progress: float, out_png: Path):
    canvas = make_ocean_bg(W, H).convert("RGBA")
    d = ImageDraw.Draw(canvas)

    # Top header badge & app name
    f_app = font(FONT_BOLD, 30)
    f_badge = font(FONT_SEMI, 23)
    draw_brand_logo(canvas, 92, 82, size=68)
    d.text((142, 61), "Mumbai WRMS", font=f_app, fill=(255, 255, 255, 255))

    bw = int(d.textlength(section_badge, font=f_badge)) + 40
    d.rounded_rectangle([W - 44 - bw, 56, W - 44, 108], radius=24, fill=(14, 165, 233, 60), outline=(56, 189, 248, 180), width=2)
    d.text((W - 44 - bw + 20, 67), section_badge, font=f_badge, fill=(186, 230, 253, 255))

    # Subtle progress bar
    d.rounded_rectangle([44, 134, W - 44, 142], radius=4, fill=(255, 255, 255, 35))
    fill_w = max(24, int((W - 88) * progress))
    d.rounded_rectangle([44, 134, 44 + fill_w, 142], radius=4, fill=(56, 189, 248, 230))

    # Punch transparent rounded viewport cutout (1008x1512 at x=36, y=166)
    vx0, vy0, vw, vh = 36, 166, 1008, 1512
    alpha = canvas.split()[3]
    cut_draw = ImageDraw.Draw(alpha)
    cut_draw.rounded_rectangle([vx0, vy0, vx0 + vw, vy0 + vh], radius=28, fill=0)
    canvas.putalpha(alpha)

    # Crisp frame outline around transparent cutout
    d = ImageDraw.Draw(canvas)
    d.rounded_rectangle([vx0 - 2, vy0 - 2, vx0 + vw + 2, vy0 + vh + 2], radius=30, outline=(56, 189, 248, 175), width=3)

    # Bottom caption pill
    d.rounded_rectangle([36, 1702, W - 36, 1884], radius=26, fill=(5, 17, 36, 242), outline=(56, 189, 248, 135), width=2)
    d.rounded_rectangle([36, 1726, 46, 1860], radius=5, fill=(56, 189, 248, 255))
    f_cap = font(FONT_BOLD, 33)
    lines = wrap_text(d, caption, f_cap, 920)
    total_h = len(lines) * 44
    cy = 1793 - total_h // 2
    for ln in lines:
        tw = d.textlength(ln, font=f_cap)
        d.text(((W - tw) / 2, cy), ln, font=f_cap, fill=(255, 255, 255, 255))
        cy += 46

    canvas.save(out_png)


def render_framed_clip(raw_webm: Path, out_mp4: Path, target_dur: float, speed_pts: float, overlay_specs: list):
    # First inspect input duration
    probe = subprocess.run([FFMPEG, "-i", str(raw_webm)], capture_output=True, text=True)
    # Build overlay PNGs and chain them cleanly inside FFmpeg
    inputs = ["-i", str(raw_webm)]
    for _, _, _, png in overlay_specs:
        inputs.extend(["-loop", "1", "-t", str(target_dur), "-i", str(png)])

    # Base: crop actual 540x810 viewport region from Playwright frame -> scale cleanly to 1008x1512, pad onto 1080x1920 at x=36,y=166
    filter_parts = [
        f"[0:v]setpts={speed_pts}*PTS,fps={FPS},trim=duration={target_dur},setpts=PTS-STARTPTS,"
        f"crop=540:810:0:0,scale=1008:1512:flags=lanczos,pad={W}:{H}:36:166:color=#07172E[base]"
    ]
    prev = "base"
    for i, (t0, t1, _, _) in enumerate(overlay_specs):
        in_idx = i + 1
        out_tag = f"v{i}"
        enable_expr = f"between(t,{t0},{t1})" if i < len(overlay_specs) - 1 else f"gte(t,{t0})"
        filter_parts.append(f"[{prev}][{in_idx}:v]overlay=0:0:enable='{enable_expr}'[{out_tag}]")
        prev = out_tag

    filter_complex = ";".join(filter_parts)
    cmd = [
        FFMPEG, "-y",
        *inputs,
        "-filter_complex", filter_complex,
        "-map", f"[{prev}]",
        "-t", str(target_dur),
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-preset", "medium",
        "-crf", "18",
        str(out_mp4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg failed on {raw_webm}: {res.stderr}")
    print(f"Composited framed clip ({target_dur}s) -> {out_mp4}")


# ---------------------------------------------------------------------------
# 6. Concatenate with Smooth Crossfades + Mix Music -> Project_Demonstration.mp4
# ---------------------------------------------------------------------------
def build_final_video():
    music_wav = ASSETS / "bg_music.wav"
    generate_ambient_music(music_wav, duration_s=118.0)

    intro_mp4 = ASSETS / "seg_00_intro.mp4"
    build_intro_clip(intro_mp4, duration_s=2.8)

    # Clip 1: Landing (4.6s)
    ov_land = ASSETS / "ov_land.png"
    build_overlay_plate(
        "01 · INTRODUCTION",
        "Unified civic platform for Mumbai's 7 reservoirs, 24 wards & citizen services",
        0.06,
        ov_land,
    )
    seg_01 = ASSETS / "seg_01_landing.mp4"
    render_framed_clip(RAW / "01_landing.webm", seg_01, target_dur=4.6, speed_pts=0.55, overlay_specs=[(0.0, 4.6, "", ov_land)])

    # Clip 2: Citizen Module (23.0s)
    ov_c1 = ASSETS / "ov_c1.png"
    ov_c2 = ASSETS / "ov_c2.png"
    ov_c3 = ASSETS / "ov_c3.png"
    build_overlay_plate("02 · CITIZEN MODULE", "Citizen Dashboard: 7 principal reservoirs & live Open-Meteo weather", 0.14, ov_c1)
    build_overlay_plate("02 · CITIZEN MODULE", "Submit water complaints with ward, locality & issue details", 0.21, ov_c2)
    build_overlay_plate("02 · CITIZEN MODULE", "Track complaint status, notifications & EN / HI / MR language switch", 0.27, ov_c3)
    seg_02 = ASSETS / "seg_02_citizen.mp4"
    render_framed_clip(
        RAW / "02_citizen.webm",
        seg_02,
        target_dur=23.0,
        speed_pts=0.97,
        overlay_specs=[(0.0, 6.2, "", ov_c1), (6.2, 14.5, "", ov_c2), (14.5, 23.0, "", ov_c3)],
    )

    # Clip 3: Officer Module (20.0s)
    ov_o1 = ASSETS / "ov_o1.png"
    ov_o2 = ASSETS / "ov_o2.png"
    ov_o3 = ASSETS / "ov_o3.png"
    build_overlay_plate("03 · OFFICER MODULE", "Officer verifies, updates & resolves the citizen complaint in workflow", 0.36, ov_o1)
    build_overlay_plate("03 · OFFICER MODULE", "Monitor reservoir observations & 24-ward supply records", 0.43, ov_o2)
    build_overlay_plate("03 · OFFICER MODULE", "Inspect ward water-quality tests: pH, turbidity & TDS thresholds", 0.48, ov_o3)
    seg_03 = ASSETS / "seg_03_officer.mp4"
    render_framed_clip(
        RAW / "03_officer.webm",
        seg_03,
        target_dur=20.0,
        speed_pts=0.88,
        overlay_specs=[(0.0, 10.2, "", ov_o1), (10.2, 15.6, "", ov_o2), (15.6, 20.0, "", ov_o3)],
    )

    # Clip 4: Admin Module (20.0s)
    ov_a1 = ASSETS / "ov_a1.png"
    ov_a2 = ASSETS / "ov_a2.png"
    ov_a3 = ASSETS / "ov_a3.png"
    build_overlay_plate("04 · ADMINISTRATOR MODULE", "Admin Console: manage users, 24 wards, 7 zones & threshold rules", 0.56, ov_a1)
    build_overlay_plate("04 · ADMINISTRATOR MODULE", "Resolved citizen complaint reflected live in Analytics & PDF/CSV reports", 0.62, ov_a2)
    build_overlay_plate("04 · ADMINISTRATOR MODULE", "System alerts & Open-Meteo, Brevo & Twilio integration settings", 0.68, ov_a3)
    seg_04 = ASSETS / "seg_04_admin.mp4"
    render_framed_clip(
        RAW / "04_admin.webm",
        seg_04,
        target_dur=20.0,
        speed_pts=1.0,
        overlay_specs=[(0.0, 5.5, "", ov_a1), (5.5, 12.5, "", ov_a2), (12.5, 20.0, "", ov_a3)],
    )

    # Clip 5: Machine Learning & Map (20.0s)
    ov_m1 = ASSETS / "ov_m1.png"
    ov_m2 = ASSETS / "ov_m2.png"
    ov_m3 = ASSETS / "ov_m3.png"
    build_overlay_plate("05 · MACHINE LEARNING", "Decision Tree estimates upcoming water-shortage risk & key factors", 0.75, ov_m1)
    build_overlay_plate("05 · MACHINE LEARNING", "Linear Regression forecasts estimated city water demand (MLD)", 0.81, ov_m2)
    build_overlay_plate("05 · MACHINE LEARNING", "Python FastAPI + Scikit-learn integrated with MERN & Leaflet ward map", 0.86, ov_m3)
    seg_05 = ASSETS / "seg_05_ml.mp4"
    render_framed_clip(
        RAW / "05_ml.webm",
        seg_05,
        target_dur=20.0,
        speed_pts=0.89,
        overlay_specs=[(0.0, 7.6, "", ov_m1), (7.6, 15.6, "", ov_m2), (15.6, 20.0, "", ov_m3)],
    )

    # Tech stack & Ending
    seg_06 = ASSETS / "seg_06_techstack.mp4"
    build_tech_stack_clip(seg_06, duration_s=15.0)

    seg_07 = ASSETS / "seg_07_ending.mp4"
    build_ending_clip(seg_07, duration_s=11.0)

    segments = [
        (intro_mp4, 2.8),
        (seg_01, 4.6),
        (seg_02, 23.0),
        (seg_03, 20.0),
        (seg_04, 20.0),
        (seg_05, 20.0),
        (seg_06, 15.0),
        (seg_07, 11.0),
    ]
    fade_d = 0.4

    cmd = [FFMPEG, "-y"]
    for p, _ in segments:
        cmd.extend(["-i", str(p)])
    cmd.extend(["-i", str(music_wav)])

    fc = []
    cur_label = "[0:v]"
    cur_offset = segments[0][1] - fade_d
    for i in range(1, len(segments)):
        next_label = f"[{i}:v]"
        out_label = f"[xf{i}]" if i < len(segments) - 1 else "[vout]"
        fc.append(f"{cur_label}{next_label}xfade=transition=fade:duration={fade_d}:offset={cur_offset:.3f}{out_label}")
        cur_label = out_label
        cur_offset += segments[i][1] - fade_d

    total_video_dur = sum(d for _, d in segments) - fade_d * (len(segments) - 1)
    audio_idx = len(segments)
    fc.append(f"[{audio_idx}:a]atrim=duration={total_video_dur:.3f},afade=t=out:st={total_video_dur - 2.5:.3f}:d=2.5[aout]")

    final_mp4 = ROOT / "Project_Demonstration.mp4"
    cmd.extend([
        "-filter_complex", ";".join(fc),
        "-map", "[vout]",
        "-map", "[aout]",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-preset", "medium",
        "-crf", "19",
        "-c:a", "aac",
        "-b:a", "192k",
        "-movflags", "+faststart",
        str(final_mp4),
    ])

    print(f"Rendering final video (~{total_video_dur:.1f}s) -> {final_mp4}")
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Final FFmpeg assemble failed: {res.stderr}")
    print(f"SUCCESS: {final_mp4} ({final_mp4.stat().st_size / (1024*1024):.2f} MB)")


if __name__ == "__main__":
    build_reel_cover()
    build_final_video()
