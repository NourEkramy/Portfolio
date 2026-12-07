/**
 * Builds the per-project demo videos used on the portfolio: a title card,
 * captioned segments of the screen recording inside a phone frame, and an end
 * card listing the stack. It follows the template of the Sanad demo — same
 * layout, type and timing — with each app in its own brand colour.
 *
 *   npm run demo                      # every project below
 *   npm run demo -- lupira-app        # just one
 *
 * Source recordings live in .raw-assets/videos/<slug>.mp4 (git-ignored).
 * Output goes to demo-videos/<slug>-demo.mp4 with a poster frame beside it.
 * That folder is git-ignored and outside public/ on purpose: the videos are
 * uploaded by hand through the dashboard, never deployed from the repo, and
 * `npm run upload:media` cannot pick them up.
 *
 * Each `segments` entry is a cut of the source recording: [from, to) in source
 * seconds, an optional speed-up, and the caption shown over it. Captions say
 * what the screen shows in plain words, and where an engineering decision is
 * visible on screen they name it — but only what the code actually does.
 *
 * Cuts deliberately avoid every frame that shows the test account's email,
 * phone number, date of birth or password. Check that again before changing
 * a cut point.
 */
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import ffmpeg from "ffmpeg-static";
import { execFile } from "node:child_process";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const run = promisify(execFile);

const ROOT = path.resolve(import.meta.dirname, "..");
const SOURCES = path.join(ROOT, ".raw-assets", "videos");
const WORK = path.join(ROOT, ".raw-assets", "demo-build");
const OUT_VIDEO = path.join(ROOT, "demo-videos");
const OUT_POSTER = OUT_VIDEO;

const FONT_DIR = process.env.FONT_DIR ?? "C:/Windows/Fonts";
GlobalFonts.registerFromPath(path.join(FONT_DIR, "segoeuib.ttf"), "SegoeBold");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "seguisb.ttf"), "SegoeSemi");
GlobalFonts.registerFromPath(path.join(FONT_DIR, "segoeui.ttf"), "SegoeReg");

// ---------------------------------------------------------------- layout --
// Measured off the Sanad reference frame by frame.
const W = 1080;
const H = 1920;
const FPS = 30;
const FADE = 0.4;
const TITLE_SECONDS = 3.5;
const END_SECONDS = 4.5;

const PHONE = { x: 194, y: 402, w: 692, h: 1460, r: 60, bezel: 16 };
const SCREEN = {
  x: PHONE.x + PHONE.bezel,
  y: PHONE.y + PHONE.bezel,
  w: PHONE.w - PHONE.bezel * 2,
  h: PHONE.h - PHONE.bezel * 2,
  r: PHONE.r - PHONE.bezel,
};
const BEZEL = "#0d1320";
const MARGIN = 96;
const CAPTION = { size: 59, lineHeight: 70, firstBaseline: 265, maxWidth: W - MARGIN * 2 };

const AUTHOR = "NourEldin Ekramy Saad";
const SITE = "noureldin-ekramy.vercel.app";

// --------------------------------------------------------------- projects --
const PROJECTS = {
  "food-delivery-app": {
    name: "Food Delivery",
    tagline: "Order from real restaurants through a live API — in English or Arabic",
    chips: ["Flutter", "MVVM + Cubit", "Dio", "Secure Storage", "Arabic & English", "160 tests"],
    // Deepened from the app's #fe7521 so white captions stay above 3:1.
    palette: { top: "#E5621D", mid: "#D9561A", bottom: "#A2400F", glow: "#FF9A57", tile: "#C24C12" },
    glyph: {
      from: "video",
      at: 0.5,
      crop: { left: 353, top: 639, width: 180, height: 180 },
      keep: "white",
      circle: 86, // drop the white page showing outside the orange logo
    },
    segments: [
      { from: 49.0, to: 55.0, caption: "Real restaurants, photographed from their own menus" },
      { from: 56.0, to: 62.0, caption: "Filter restaurants by cuisine" },
      { from: 111.6, to: 117.6, caption: "Open a restaurant and add a dish" },
      { from: 118.0, to: 123.9, caption: "Set quantities, then choose how to pay" },
      { from: 125.0, to: 128.4, caption: "A real order, placed through a live API" },
      { from: 128.4, to: 135.6, caption: "Every order kept — and cancellable" },
      { from: 97.0, to: 100.0, caption: "Save delivery addresses" },
      { from: 103.0, to: 106.2, caption: "Cards stay on the phone — only the last four digits are kept" },
      // The side drawer, with the account's email, is open until 64.8 and
      // slides out again from 74.4 — these bounds sit inside that window.
      { from: 65.1, to: 74.1, speed: 1.25, caption: "Fully in Arabic, mirrored right to left" },
    ],
  },

  "recipe-app": {
    name: "Food Recipe",
    tagline: "Find a recipe, and every ingredient goes on your shopping list",
    chips: ["Flutter", "Clean Architecture", "Provider", "GetIt", "Dio"],
    palette: { top: "#2C978E", mid: "#23887F", bottom: "#155C56", glow: "#52C7BB", tile: "#1B7069" },
    glyph: {
      from: "video",
      at: 22,
      crop: { left: 490, top: 2074, width: 100, height: 100 },
      keep: "white",
    },
    segments: [
      { from: 16.0, to: 24.0, caption: "Featured picks and popular recipes" },
      { from: 24.0, to: 33.2, speed: 1.25, caption: "Browse by category" },
      { from: 33.6, to: 38.0, caption: "Calories, time, servings and difficulty at a glance" },
      { from: 38.0, to: 48.5, speed: 1.3, caption: "Every ingredient, with quantities — straight to the cart" },
      { from: 51.5, to: 65.0, speed: 1.6, caption: "Search, or start from Editor's Choice" },
      { from: 65.5, to: 74.2, caption: "Your shopping list, written for you" },
    ],
  },

  "lupira-app": {
    name: "Lupira",
    tagline: "Early lupus screening from symptoms and lab results — 96.95% accuracy in published research",
    chips: ["Flutter", "BLoC", "Node.js", "MongoDB", "Arabic & English", "Published research"],
    palette: { top: "#6A3E96", mid: "#5E3488", bottom: "#3A1D5E", glow: "#9468C8", tile: "#4E2A74" },
    glyph: {
      from: "image",
      src: "public/media/lupira-app/screen-003.webp",
      crop: { left: 270, top: 650, width: 280, height: 280 },
      keep: "dark",
    },
    // The recording carries Android's 48px navigation bar along the bottom.
    sourceCrop: { width: 400, height: 800, x: 0, y: 0 },
    segments: [
      { from: 71.9, to: 76.0, caption: "It starts with the lab tests you'll need" },
      { from: 76.4, to: 81.4, caption: "Every answer validated, every term explained" },
      { from: 81.4, to: 114.8, speed: 3, caption: "Symptoms and lab results, scored against clinical criteria" },
      { from: 114.8, to: 118.0, caption: "A result — and a clear next step: see a doctor" },
      { from: 125.6, to: 132.9, caption: "Reading from trusted clinical sources" },
      { from: 138.6, to: 151.6, speed: 1.6, caption: "Every result kept — and yours to delete" },
      { from: 164.8, to: 173.6, speed: 1.25, caption: "Fully in Arabic, right to left" },
    ],
  },
};

// ---------------------------------------------------------------- drawing --
/** Adds a rounded rectangle to the current path without starting a new one. */
function addRoundRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  addRoundRect(ctx, x, y, w, h, r);
}

function hexAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Brand gradient, a soft glow from the top right, and a faint dot grid. */
function drawBackground(ctx, palette) {
  const base = ctx.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, palette.top);
  base.addColorStop(0.45, palette.mid);
  base.addColorStop(1, palette.bottom);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.84, H * 0.07, 0, W * 0.84, H * 0.07, W * 0.85);
  glow.addColorStop(0, hexAlpha(palette.glow, 0.55));
  glow.addColorStop(1, hexAlpha(palette.glow, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  for (let y = 19; y < H; y += 38) {
    for (let x = 19; x < W; x += 38) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** The app icon: a rounded tile in a deeper brand shade with the white glyph. */
function drawTile(ctx, cx, cy, size, palette, glyph, shadow = true) {
  const x = cx - size / 2;
  const y = cy - size / 2;
  const r = size * 0.23;

  ctx.save();
  if (shadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
    ctx.shadowBlur = size * 0.17;
    ctx.shadowOffsetY = size * 0.065;
  }
  const fill = ctx.createLinearGradient(x, y, x + size, y + size);
  fill.addColorStop(0, palette.tile);
  fill.addColorStop(1, palette.mid);
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, size, size, r);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = Math.max(1, size * 0.01);
  roundRect(ctx, x + 1, y + 1, size - 2, size - 2, r);
  ctx.stroke();
  ctx.restore();

  const g = size * 0.58;
  const ratio = glyph.width / glyph.height;
  const gw = ratio >= 1 ? g : g * ratio;
  const gh = ratio >= 1 ? g / ratio : g;
  ctx.drawImage(glyph, cx - gw / 2, cy - gh / 2, gw, gh);
}

/** Greedy word wrap against a measured width. */
function wrap(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return balance(ctx, lines, maxWidth);
}

/**
 * Evens out a two-line wrap. Greedy wrapping fills line one and can leave a
 * single word stranded on line two ("written for / you"); this moves words
 * down while that makes the two lines closer in width.
 */
function balance(ctx, lines, maxWidth) {
  if (lines.length !== 2) return lines;
  let [a, b] = [lines[0].split(" "), lines[1].split(" ")];
  const width = (words) => ctx.measureText(words.join(" ")).width;
  while (a.length > 1) {
    const nextA = a.slice(0, -1);
    const nextB = [a.at(-1), ...b];
    const before = Math.abs(width(a) - width(b));
    const after = Math.abs(width(nextA) - width(nextB));
    if (after >= before || width(nextB) > maxWidth || width(nextB) > width(nextA) * 1.08) break;
    [a, b] = [nextA, nextB];
  }
  return [a.join(" "), b.join(" ")];
}

function header(ctx, project, palette, glyph) {
  drawTile(ctx, MARGIN + 26, 114, 52, palette, glyph, false);
  ctx.fillStyle = "#ffffff";
  ctx.font = "32px SegoeBold";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(project.name, MARGIN + 67, 126);
}

/** A feature plate: background, phone body with its shadow, header, caption. */
function featurePlate(project, palette, glyph, caption) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  drawBackground(ctx, palette);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.38)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 26;
  ctx.fillStyle = BEZEL;
  roundRect(ctx, PHONE.x, PHONE.y, PHONE.w, PHONE.h, PHONE.r);
  ctx.fill();
  ctx.restore();

  header(ctx, project, palette, glyph);

  ctx.fillStyle = "#ffffff";
  ctx.font = `${CAPTION.size}px SegoeSemi`;
  const lines = wrap(ctx, caption, CAPTION.maxWidth);
  if (lines.length > 2) {
    throw new Error(`Caption wraps to ${lines.length} lines, the layout fits 2: "${caption}"`);
  }
  lines.forEach((line, i) => ctx.fillText(line, MARGIN, CAPTION.firstBaseline + i * CAPTION.lineHeight));
  return canvas.encode("png");
}

/**
 * The bezel ring that sits over the recording. Drawn as the outer rounded
 * rectangle minus the inner one, so it also covers the recording's square
 * corners.
 */
function bezelRing() {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = BEZEL;
  // Both outlines in one path; even-odd leaves the screen transparent.
  ctx.beginPath();
  addRoundRect(ctx, PHONE.x, PHONE.y, PHONE.w, PHONE.h, PHONE.r);
  addRoundRect(ctx, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, SCREEN.r);
  ctx.fill("evenodd");

  ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
  ctx.lineWidth = 2;
  roundRect(ctx, PHONE.x + 1, PHONE.y + 1, PHONE.w - 2, PHONE.h - 2, PHONE.r - 1);
  ctx.stroke();
  return canvas.encode("png");
}

function titleCard(project, palette, glyph) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  drawBackground(ctx, palette);
  drawTile(ctx, W / 2, 760, 216, palette, glyph);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "125px SegoeBold";
  ctx.fillText(project.name, W / 2, 1035);

  ctx.font = "40px SegoeReg";
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  wrap(ctx, project.tagline, 880).forEach((line, i) => ctx.fillText(line, W / 2, 1150 + i * 57));
  return canvas.encode("png");
}

/**
 * Splits chips into as few centred rows as fit, then chooses the split that
 * keeps the rows closest in width — so the last row is never one lonely chip.
 */
function chipRows(chips, gap, maxWidth) {
  const rowWidth = (row) => row.reduce((sum, c) => sum + c.width, 0) + gap * (row.length - 1);

  let count = 1;
  let running = 0;
  for (const chip of chips) {
    const next = running ? running + gap + chip.width : chip.width;
    if (next > maxWidth && running) {
      count += 1;
      running = chip.width;
    } else running = next;
  }

  let best = null;
  const search = (start, rows) => {
    if (rows.length === count - 1) {
      const all = [...rows, chips.slice(start)];
      if (!all.at(-1).length || all.some((row) => rowWidth(row) > maxWidth)) return;
      const widest = Math.max(...all.map(rowWidth));
      if (!best || widest < best.widest) best = { rows: all, widest };
      return;
    }
    for (let end = start + 1; end < chips.length; end++) search(end, [...rows, chips.slice(start, end)]);
  };
  search(0, []);
  return best ? best.rows : [chips];
}

function endCard(project, palette, glyph) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  drawBackground(ctx, palette);
  drawTile(ctx, W / 2, 660, 200, palette, glyph);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "120px SegoeBold";
  ctx.fillText(project.name, W / 2, 930);

  // Pills, wrapped into centred rows.
  ctx.font = "32px SegoeSemi";
  const padX = 32;
  const gap = 18;
  const chipH = 76;
  const rows = chipRows(
    project.chips.map((label) => ({ label, width: ctx.measureText(label).width + padX * 2 })),
    gap,
    900,
  );

  rows.forEach((row, r) => {
    const total = row.reduce((sum, chip) => sum + chip.width, 0) + gap * (row.length - 1);
    let x = (W - total) / 2;
    const y = 1000 + r * (chipH + gap);
    for (const chip of row) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      roundRect(ctx, x, y, chip.width, chipH, chipH / 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(chip.label, x + chip.width / 2, y + 50);
      x += chip.width + gap;
    }
  });

  const below = 1000 + rows.length * (chipH + gap) + 110;
  ctx.font = "38px SegoeSemi";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(AUTHOR, W / 2, below);
  ctx.font = "36px SegoeReg";
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  ctx.fillText(SITE, W / 2, below + 63);
  return canvas.encode("png");
}

// --------------------------------------------------------------- glyphs --
/** Lifts the app's own icon out of a frame and turns it into a white glyph. */
async function extractGlyph(slug, spec, workDir) {
  let src = spec.src ? path.join(ROOT, spec.src) : null;
  if (spec.from === "video") {
    src = path.join(workDir, "glyph-frame.png");
    await run(ffmpeg, ["-y", "-loglevel", "error", "-ss", String(spec.at), "-i",
      path.join(SOURCES, `${slug}.mp4`), "-frames:v", "1", src]);
  }

  const { data, info } = await sharp(src).extract(spec.crop).raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(info.width * info.height * 4);
  const cx = info.width / 2;
  const cy = info.height / 2;

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      const o = (y * info.width + x) * 4;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      let alpha;
      if (spec.keep === "white") {
        const m = Math.min(r, g, b);
        alpha = m > 235 ? 255 : m > 200 ? Math.round(((m - 200) / 35) * 255) : 0;
      } else {
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        alpha = l < 150 ? 255 : l < 205 ? Math.round(((205 - l) / 55) * 255) : 0;
      }
      if (spec.circle && Math.hypot(x - cx, y - cy) > spec.circle) alpha = 0;
      out[o] = out[o + 1] = out[o + 2] = 255;
      out[o + 3] = alpha;
    }
  }

  // Trim to the glyph's own bounds so it centres properly on the tile.
  const file = path.join(workDir, "glyph.png");
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim({ threshold: 1 })
    .png()
    .toFile(file);
  return loadImage(file);
}

// ---------------------------------------------------------------- encode --
async function ff(args) {
  try {
    await run(ffmpeg, ["-y", "-loglevel", "error", ...args], { maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    throw new Error(`ffmpeg failed: ${error.stderr || error.message}`);
  }
}

/** A still card held for `seconds`. */
async function stillClip(png, seconds, out) {
  await ff(["-loop", "1", "-framerate", String(FPS), "-t", String(seconds), "-i", png,
    "-vf", "format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-an", out]);
}

/** One captioned segment: plate, then the recording in the screen, then the bezel. */
async function featureClip(source, segment, sourceCrop, plate, ring, out) {
  const speed = segment.speed ?? 1;
  const span = segment.to - segment.from;
  const seconds = span / speed;
  const crop = sourceCrop ? `crop=${sourceCrop.width}:${sourceCrop.height}:${sourceCrop.x}:${sourceCrop.y},` : "";

  const graph = [
    `[1:v]${crop}setpts=(PTS-STARTPTS)/${speed},fps=${FPS},` +
      `scale=${SCREEN.w}:${SCREEN.h}:force_original_aspect_ratio=increase:flags=lanczos,` +
      `crop=${SCREEN.w}:${SCREEN.h},setsar=1[rec]`,
    `[0:v][rec]overlay=${SCREEN.x}:${SCREEN.y}:shortest=1[a]`,
    `[a][2:v]overlay=0:0:shortest=1,format=yuv420p[v]`,
  ].join(";");

  await ff([
    "-loop", "1", "-framerate", String(FPS), "-i", plate,
    "-ss", String(segment.from), "-t", String(span), "-i", source,
    "-loop", "1", "-framerate", String(FPS), "-i", ring,
    "-filter_complex", graph, "-map", "[v]", "-t", seconds.toFixed(3), "-r", String(FPS),
    "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-an", out,
  ]);
  return seconds;
}

/** Joins clips with crossfades and writes the final, web-ready file. */
async function join(clips, out) {
  const inputs = clips.flatMap((clip) => ["-i", clip.file]);
  const parts = [];
  let previous = "[0:v]";
  let elapsed = clips[0].seconds;
  for (let i = 1; i < clips.length; i++) {
    const offset = elapsed - FADE;
    const label = i === clips.length - 1 ? "[v]" : `[x${i}]`;
    parts.push(`${previous}[${i}:v]xfade=transition=fade:duration=${FADE}:offset=${offset.toFixed(3)}${label}`);
    previous = label;
    elapsed = offset + clips[i].seconds;
  }

  await ff([
    ...inputs, "-filter_complex", parts.join(";"), "-map", "[v]",
    "-r", String(FPS), "-c:v", "libx264", "-preset", "slow", "-crf", "26",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out,
  ]);
  return elapsed;
}

// ------------------------------------------------------------------ main --
async function build(slug) {
  const project = PROJECTS[slug];
  const source = path.join(SOURCES, `${slug}.mp4`);
  if (!existsSync(source)) throw new Error(`Missing source recording: ${source}`);

  const workDir = path.join(WORK, slug);
  await rm(workDir, { recursive: true, force: true });
  await mkdir(workDir, { recursive: true });

  const glyph = await extractGlyph(slug, project.glyph, workDir);
  const palette = project.palette;
  const ring = path.join(workDir, "ring.png");
  await writeFile(ring, await bezelRing());

  const clips = [];

  const title = path.join(workDir, "title.png");
  await writeFile(title, await titleCard(project, palette, glyph));
  const titleClip = path.join(workDir, "00-title.mp4");
  await stillClip(title, TITLE_SECONDS, titleClip);
  clips.push({ file: titleClip, seconds: TITLE_SECONDS });

  for (const [i, segment] of project.segments.entries()) {
    const n = String(i + 1).padStart(2, "0");
    const plate = path.join(workDir, `${n}-plate.png`);
    await writeFile(plate, await featurePlate(project, palette, glyph, segment.caption));
    const clip = path.join(workDir, `${n}.mp4`);
    const seconds = await featureClip(source, segment, project.sourceCrop, plate, ring, clip);
    clips.push({ file: clip, seconds });
    process.stdout.write(`  ${n} ${seconds.toFixed(1).padStart(4)}s  ${segment.caption}\n`);
  }

  const end = path.join(workDir, "end.png");
  await writeFile(end, await endCard(project, palette, glyph));
  const endClip = path.join(workDir, "99-end.mp4");
  await stillClip(end, END_SECONDS, endClip);
  clips.push({ file: endClip, seconds: END_SECONDS });

  await mkdir(OUT_VIDEO, { recursive: true });
  await mkdir(OUT_POSTER, { recursive: true });
  const video = path.join(OUT_VIDEO, `${slug}-demo.mp4`);
  const total = await join(clips, video);

  if (total > 120) throw new Error(`${slug} runs ${total.toFixed(1)}s — over the two-minute limit`);

  // Poster: a moment into the first feature, once the crossfade has settled.
  const posterPng = path.join(workDir, "poster.png");
  await ff(["-ss", String(TITLE_SECONDS + 1.2), "-i", video, "-frames:v", "1", posterPng]);
  const poster = path.join(OUT_POSTER, `${slug}-demo.webp`);
  await sharp(posterPng).resize({ width: 720 }).webp({ quality: 82 }).toFile(poster);

  const { size } = await stat(video);
  console.log(`  → ${path.relative(ROOT, video)}  ${total.toFixed(1)}s, ${(size / 1048576).toFixed(1)} MB`);
}

const requested = process.argv.slice(2);
const slugs = requested.length ? requested : Object.keys(PROJECTS);
for (const slug of slugs) {
  if (!PROJECTS[slug]) throw new Error(`Unknown project "${slug}". Known: ${Object.keys(PROJECTS).join(", ")}`);
  console.log(`\n${slug}`);
  await build(slug);
}
