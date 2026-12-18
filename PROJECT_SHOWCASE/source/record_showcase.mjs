import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'file:///C:/Users/vaibh/.gemini/antigravity/brain/371b42ce-8af0-4496-96c1-3eb4223e7581/scratch/recorder/node_modules/playwright-core/index.mjs';

const BASE_URL = 'http://127.0.0.1:5056';
const CHROME_PATH =
  'C:\\Users\\vaibh\\AppData\\Local\\ms-playwright\\chromium-1259\\chrome-win64\\chrome.exe';

const SOURCE_DIR = 'C:\\Water resource managment system\\PROJECT_SHOWCASE\\source';
const RAW_DIR = path.join(SOURCE_DIR, 'raw_clips');
const SHOTS_DIR = path.join(SOURCE_DIR, 'screenshots');
fs.mkdirSync(RAW_DIR, { recursive: true });
fs.mkdirSync(SHOTS_DIR, { recursive: true });

const VIEWPORT = { width: 540, height: 810 };
const VIDEO_SIZE = { width: 1080, height: 1620 };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function loginToken(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`Login failed for ${email}: HTTP ${res.status}`);
  return await res.json();
}

async function installCursorOverlay(context) {
  await context.addInitScript(() => {
    const setup = () => {
      if (document.getElementById('showcase-cursor-dot')) return;
      const dot = document.createElement('div');
      dot.id = 'showcase-cursor-dot';
      Object.assign(dot.style, {
        position: 'fixed',
        left: '270px',
        top: '405px',
        width: '22px',
        height: '22px',
        borderRadius: '9999px',
        background: 'rgba(14, 165, 233, 0.28)',
        border: '2.5px solid #0284C7',
        boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        zIndex: '2147483647',
        transition: 'transform 120ms ease-out',
      });
      document.documentElement.appendChild(dot);

      window.__moveCursor = (x, y) => {
        dot.style.left = `${x}px`;
        dot.style.top = `${y}px`;
      };
      window.__clickRipple = (x, y) => {
        dot.style.left = `${x}px`;
        dot.style.top = `${y}px`;
        dot.style.transform = 'translate(-50%, -50%) scale(0.75)';
        setTimeout(() => {
          dot.style.transform = 'translate(-50%, -50%) scale(1)';
        }, 140);

        const ring = document.createElement('div');
        Object.assign(ring.style, {
          position: 'fixed',
          left: `${x}px`,
          top: `${y}px`,
          width: '20px',
          height: '20px',
          borderRadius: '9999px',
          border: '2.5px solid #0284C7',
          transform: 'translate(-50%, -50%) scale(1)',
          opacity: '0.9',
          pointerEvents: 'none',
          zIndex: '2147483646',
          transition: 'transform 420ms ease-out, opacity 420ms ease-out',
        });
        document.documentElement.appendChild(ring);
        requestAnimationFrame(() => {
          ring.style.transform = 'translate(-50%, -50%) scale(2.4)';
          ring.style.opacity = '0';
        });
        setTimeout(() => ring.remove(), 460);
      };
    };
    if (document.documentElement) setup();
    else window.addEventListener('DOMContentLoaded', setup);
    window.addEventListener('load', setup);
  });
}

let cursorPos = { x: 270, y: 405 };

async function glideTo(page, x, y, steps = 14) {
  const sx = cursorPos.x;
  const sy = cursorPos.y;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const nx = sx + (x - sx) * ease;
    const ny = sy + (y - sy) * ease;
    await page.mouse.move(nx, ny);
    await page.evaluate(([cx, cy]) => window.__moveCursor?.(cx, cy), [nx, ny]).catch(() => {});
    await wait(16);
  }
  cursorPos = { x, y };
}

async function smoothClick(page, locatorOrSelector) {
  const loc = typeof locatorOrSelector === 'string' ? page.locator(locatorOrSelector).first() : locatorOrSelector.first();
  await loc.scrollIntoViewIfNeeded();
  await wait(180);
  const box = await loc.boundingBox();
  if (!box) throw new Error(`Element not visible for click: ${locatorOrSelector}`);
  const tx = box.x + box.width / 2;
  const ty = box.y + box.height / 2;
  await glideTo(page, tx, ty);
  await page.evaluate(([cx, cy]) => window.__clickRipple?.(cx, cy), [tx, ty]).catch(() => {});
  await loc.click();
  await wait(240);
}

async function smoothScrollBy(page, deltaY, durationMs = 1100) {
  const steps = Math.max(12, Math.round(durationMs / 25));
  const stepY = deltaY / steps;
  for (let i = 0; i < steps; i++) {
    await page.evaluate((dy) => window.scrollBy(0, dy), stepY);
    await wait(25);
  }
}

async function newAuthContext(browser, authData = null) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    recordVideo: { dir: RAW_DIR, size: VIDEO_SIZE },
  });
  await installCursorOverlay(context);
  if (authData) {
    await context.addInitScript(({ token, user }) => {
      localStorage.setItem('mwrms_token', token);
      localStorage.setItem('mwrms_user', JSON.stringify(user));
      localStorage.setItem('mwrms_lang', 'en');
    }, authData);
  }
  cursorPos = { x: 270, y: 405 };
  return context;
}

async function saveClip(page, context, targetName) {
  const vid = page.video();
  await context.close();
  if (!vid) return;
  const srcPath = await vid.path();
  const destPath = path.join(RAW_DIR, targetName);
  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  fs.renameSync(srcPath, destPath);
  console.log(`Saved raw clip: ${destPath}`);
}

const ONLY_ML = process.argv.includes('--only-ml');

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
});

try {
  // Pre-authenticate silently so zero passwords are ever visible on screen
  const citizenAuth = await loginToken('aarav.mehta@citizen.demo', 'Demo@123');
  const officerAuth = await loginToken('priya.kulkarni@waterdept.demo', 'Demo@123');
  const adminAuth = await loginToken('admin@mumbaiwrms.demo', 'PassSPIT@123');

  if (!ONLY_ML) {
  // ---------------------------------------------------------------------------
  // CLIP 1: Public Landing Page (~5.5s)
  // ---------------------------------------------------------------------------
  {
    const ctx = await newAuthContext(browser, null);
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await wait(1400);
    await smoothScrollBy(page, 620, 1800);
    await wait(900);
    await smoothScrollBy(page, 520, 1400);
    await wait(700);
    await saveClip(page, ctx, '01_landing.webm');
  }

  // ---------------------------------------------------------------------------
  // CLIP 2: Citizen Module (~22s)
  // Dashboard + Reservoirs + Weather + Submit Complaint + Track + Notifications + EN/HI/MR switch
  // ---------------------------------------------------------------------------
  let submittedComplaintLocality = 'Dadar West - Tilak Bridge';
  {
    const ctx = await newAuthContext(browser, citizenAuth);
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    await wait(1200);
    await smoothScrollBy(page, 460, 1200); // Weather & 7 reservoirs
    await wait(1100);

    // Submit Citizen Complaint
    await page.goto(`${BASE_URL}/complaints/new`, { waitUntil: 'networkidle' });
    await wait(800);
    await smoothClick(page, '#comp-ward');
    await page.selectOption('#comp-ward', 'G/N');
    await wait(300);
    await smoothClick(page, '#comp-locality');
    await page.fill('#comp-locality', submittedComplaintLocality);
    await wait(300);
    await smoothClick(page, '#comp-desc');
    await page.fill(
      '#comp-desc',
      'Minor main pipeline seepage spotted near Tilak Bridge junction; requesting field inspection.'
    );
    await wait(450);
    await smoothClick(page, page.locator('button[type="submit"]'));
    await page.waitForURL(/\/complaints\/[a-f0-9]+/i, { timeout: 10000 }).catch(() => {});
    await wait(1400);

    // Check My Complaints & Notifications + Multilingual Switcher (EN / HI / MR)
    await page.goto(`${BASE_URL}/complaints`, { waitUntil: 'networkidle' });
    await wait(1300);
    await page.goto(`${BASE_URL}/notifications`, { waitUntil: 'networkidle' });
    await wait(1000);
    await smoothClick(page, page.getByRole('button', { name: 'हिन्दी' }));
    await wait(1100);
    await smoothClick(page, page.getByRole('button', { name: 'मराठी' }));
    await wait(1100);
    await smoothClick(page, page.getByRole('button', { name: 'English' }));
    await wait(800);
    await saveClip(page, ctx, '02_citizen.webm');
  }

  // ---------------------------------------------------------------------------
  // CLIP 3: Water Department Officer Module (~20s)
  // Assigned queue -> Verify & Resolve Citizen Complaint -> Sources -> Wards -> Quality
  // ---------------------------------------------------------------------------
  {
    const ctx = await newAuthContext(browser, officerAuth);
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/complaints`, { waitUntil: 'networkidle' });
    await wait(1200);

    // Open Inspect drawer on the newly created complaint card (mobile card view at 540px width)
    const firstCard = page
      .locator('.divide-y > div')
      .filter({ hasText: submittedComplaintLocality })
      .first();
    await smoothClick(page, firstCard.getByRole('button', { name: /Update/i }));
    await wait(800);

    // Step 1: Submitted -> Verified
    await page.selectOption('#drawer-status', 'Verified');
    await page.fill('#drawer-audit-note', 'Verified seepage location in Ward G/N.');
    await smoothClick(page, page.getByRole('button', { name: /Save Inspection Update/i }));
    await wait(900);

    // Step 2: Verified -> In Progress -> Resolved cleanly
    await smoothClick(page, firstCard.getByRole('button', { name: /Update/i }));
    await wait(500);
    await page.selectOption('#drawer-status', 'In Progress');
    await page.fill('#drawer-audit-note', 'Repair crew dispatched with clamp kit.');
    await smoothClick(page, page.getByRole('button', { name: /Save Inspection Update/i }));
    await wait(900);

    await smoothClick(page, firstCard.getByRole('button', { name: /Update/i }));
    await wait(500);
    await page.selectOption('#drawer-status', 'Resolved');
    await page.fill('#drawer-audit-note', 'Pipe joint sealed and normal ward pressure restored.');
    await smoothClick(page, page.getByRole('button', { name: /Save Inspection Update/i }));
    await wait(1100);

    // Reservoir observations, Ward supply monitoring, Water quality records
    await page.goto(`${BASE_URL}/sources`, { waitUntil: 'networkidle' });
    await wait(1500);
    await smoothScrollBy(page, 380, 1000);
    await wait(900);

    await page.goto(`${BASE_URL}/wards`, { waitUntil: 'networkidle' });
    await wait(1800);

    await page.goto(`${BASE_URL}/quality`, { waitUntil: 'networkidle' });
    await wait(1900);

    await saveClip(page, ctx, '03_officer.webm');
  }

  // ---------------------------------------------------------------------------
  // CLIP 4: Administrator Module (~20s)
  // Admin Dashboard (Users / Zones / Thresholds) -> Complaints -> Analytics -> Alerts -> Integrations
  // ---------------------------------------------------------------------------
  {
    const ctx = await newAuthContext(browser, adminAuth);
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle' });
    await wait(1800);
    await smoothScrollBy(page, 320, 900);
    await wait(900);

    await page.goto(`${BASE_URL}/complaints`, { waitUntil: 'networkidle' });
    await wait(1700);

    await page.goto(`${BASE_URL}/analytics`, { waitUntil: 'networkidle' });
    await wait(1600);
    await smoothScrollBy(page, 500, 1200);
    await wait(1300);

    await page.goto(`${BASE_URL}/alerts`, { waitUntil: 'networkidle' });
    await wait(1700);

    await page.goto(`${BASE_URL}/admin/integrations`, { waitUntil: 'networkidle' });
    await wait(1600);
    await smoothScrollBy(page, 520, 1200);
    await wait(1200);

    await saveClip(page, ctx, '04_admin.webm');
  }
  } // end !ONLY_ML

  // ---------------------------------------------------------------------------
  // CLIP 5: Machine Learning Features & Ward Map (~22s)
  // Shortage Risk Decision Tree + Demand Forecast Linear Regression + Leaflet Ward Map
  // ---------------------------------------------------------------------------
  {
    const ctx = await newAuthContext(browser, adminAuth);
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    await wait(1100);
    await page.evaluate(() => {
      const el = [...document.querySelectorAll('*')].find((n) => n.textContent?.trim() === 'Upcoming Water-Shortage Risk');
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 95, behavior: 'smooth' });
    });
    await wait(2400);
    await smoothScrollBy(page, 280, 1200); // reveal probabilities & contributing factors
    await wait(2600);

    await page.goto(`${BASE_URL}/analytics`, { waitUntil: 'networkidle' });
    await wait(1200);
    await page.evaluate(() => {
      const el = [...document.querySelectorAll('*')].find((n) => n.textContent?.trim() === 'Water Demand Forecast');
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' });
    });
    await wait(2600);
    await smoothScrollBy(page, 340, 1200); // reveal full Linear Regression chart
    await wait(3200);

    await page.goto(`${BASE_URL}/map`, { waitUntil: 'networkidle' });
    await wait(1400);
    await smoothScrollBy(page, 560, 1100); // reveal live Leaflet OpenStreetMap markers
    await wait(2600);

    await saveClip(page, ctx, '05_ml.webm');
  }

  if (!ONLY_ML) {
  // ---------------------------------------------------------------------------
  // High-res Desktop Screenshots for Instagram Reel Cover & Visual Inspection
  // ---------------------------------------------------------------------------
  {
    const shotCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
    });
    await shotCtx.addInitScript(({ token, user }) => {
      localStorage.setItem('mwrms_token', token);
      localStorage.setItem('mwrms_user', JSON.stringify(user));
      localStorage.setItem('mwrms_lang', 'en');
    }, adminAuth);
    const page = await shotCtx.newPage();

    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    await wait(1400);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'cover_dashboard.png') });

    await page.goto(`${BASE_URL}/analytics`, { waitUntil: 'networkidle' });
    await wait(1400);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'cover_analytics.png') });

    await page.goto(`${BASE_URL}/map`, { waitUntil: 'networkidle' });
    await wait(2000);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'cover_map.png') });

    await shotCtx.close();
  }
  } // end !ONLY_ML
} finally {
  await browser.close();
}

console.log('ALL_RECORDINGS_COMPLETE');
