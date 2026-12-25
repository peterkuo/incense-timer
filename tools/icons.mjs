// Original minimalist incense burner & curling smoke icon for incense-timer.
// Generated with zero external dependencies using Node built-in zlib.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  return Buffer.concat([u32(data.length), body, u32(crc32(body))]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function blend(rgb, r, g, b, a) {
  const k = clamp(a, 0, 1);
  rgb[0] = rgb[0] * (1 - k) + r * k;
  rgb[1] = rgb[1] * (1 - k) + g * k;
  rgb[2] = rgb[2] * (1 - k) + b * k;
}

// Smooth analytic S-curve distance for continuous silk-like smoke without banding
function smokeField(u, v, xShift, yStart, height, ampBase, ampGrow, freq, wBase, wGrow) {
  const t = (yStart - v) / height;
  if (t < -0.06 || t > 1.06) return 0;
  const tc = clamp(t, 0, 1);
  const cx = 0.50 + xShift + Math.sin(tc * Math.PI * freq) * (ampBase + tc * ampGrow) + tc * 0.025;
  const d = Math.abs(u - cx);
  const w = wBase + tc * wGrow;
  const fadeIn = smoothstep(0.0, 0.08, t);
  const fadeOut = 1 - smoothstep(0.58, 1.0, t);
  const edge = 1 - smoothstep(w * 0.14, w, d);
  return edge * fadeIn * fadeOut;
}

function renderIcon(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;

      // Deep ink-charcoal paper backdrop
      const bgDist = Math.hypot((u - 0.5) * 1.05, (v - 0.48) * 1.05);
      const tBg = clamp(bgDist / 0.78, 0, 1);
      const rgb = [
        28 * (1 - tBg) + 14 * tBg,
        24 * (1 - tBg) + 12 * tBg,
        20 * (1 - tBg) + 10 * tBg
      ];

      // Restrained warm ember ambient glow
      const emberDist = Math.hypot(u - 0.5, v - 0.455);
      const halo = Math.exp(-(emberDist * emberDist) / 0.011) * 0.34;
      blend(rgb, 212, 92, 48, halo);
      const haloWide = Math.exp(-(emberDist * emberDist) / 0.048) * 0.09;
      blend(rgb, 168, 108, 66, haloWide);

      // Continuous curling silk smoke (analytic SDF: zero banding!)
      const sMain = smokeField(u, v, 0.0, 0.448, 0.325, 0.022, 0.068, 1.85, 0.008, 0.028);
      blend(rgb, 236, 229, 216, sMain * 0.62);

      const sCore = smokeField(u, v, 0.0, 0.448, 0.25, 0.022, 0.068, 1.85, 0.004, 0.010);
      blend(rgb, 244, 238, 228, sCore * 0.34);

      const sWisp = smokeField(u, v, -0.028, 0.36, 0.23, 0.015, 0.055, 1.55, 0.010, 0.036);
      blend(rgb, 216, 210, 200, sWisp * 0.20);

      // Stick of sandalwood incense
      const stickHalfW = 0.015;
      if (v >= 0.485 && v <= 0.708) {
        const dx = Math.abs(u - 0.5);
        const mask = 1 - smoothstep(stickHalfW - 0.003, stickHalfW + 0.003, dx);
        const shade = clamp(1.06 - (u - 0.490) * 16, 0.62, 1.12);
        blend(rgb, 178 * shade, 138 * shade, 98 * shade, mask);
      }

      // Short delicate ash tip
      if (v >= 0.458 && v <= 0.489) {
        const dx = Math.abs(u - 0.5 - (0.489 - v) * 0.07);
        const mask = 1 - smoothstep(stickHalfW - 0.003, stickHalfW + 0.002, dx);
        blend(rgb, 172, 165, 155, mask * 0.90);
      }

      // Glowing vermilion ember
      const eDist = Math.hypot(u - 0.5, (v - 0.458) * 1.1);
      const emberCore = 1 - smoothstep(0.012, 0.027, eDist);
      blend(rgb, 232, 92, 48, emberCore);
      const emberHot = 1 - smoothstep(0.003, 0.012, eDist);
      blend(rgb, 255, 206, 146, emberHot * 0.95);

      // Soft contact shadow below censer
      const shDist = Math.hypot((u - 0.5) / 0.24, (v - 0.858) / 0.028);
      if (shDist < 1.2) {
        blend(rgb, 0, 0, 0, (1 - smoothstep(0.2, 1.0, shDist)) * 0.52);
      }

      // Ash mound inside ceramic censer
      if (v >= 0.66 && v <= 0.72) {
        const moundH = 0.026 * Math.exp(-Math.pow((u - 0.5) / 0.145, 2));
        const moundTop = 0.706 - moundH;
        if (v >= moundTop - 0.005) {
          const mAlpha = smoothstep(moundTop - 0.004, moundTop + 0.004, v) *
            (1 - smoothstep(0.175, 0.192, Math.abs(u - 0.5)));
          const shade = clamp(1.04 - (v - moundTop) * 14, 0.66, 1.06);
          blend(rgb, 154 * shade, 146 * shade, 134 * shade, mAlpha);
        }
      }

      // Smooth rounded dark stoneware bowl (continuous profile, matching main canvas)
      if (v >= 0.695 && v <= 0.858) {
        const tv = clamp((v - 0.698) / 0.155, 0, 1);
        // Smooth super-elliptical bowl: widest cleanly at rim, gracefully rounding into foot
        const halfW = 0.212 * Math.pow(Math.max(0, 1 - Math.pow(tv, 2.35)), 0.36);
        const effW = Math.max(halfW, 0.0);
        const dx = Math.abs(u - 0.5);
        const mask = (1 - smoothstep(effW - 0.004, effW + 0.004, dx)) *
          smoothstep(0.695, 0.701, v) *
          (1 - smoothstep(0.846, 0.854, v));
        // Soft cylindrical studio shading from upper left
        const light = 0.64 + 0.46 * Math.exp(-Math.pow((u - 0.405) / 0.16, 2)) - tv * 0.22;
        blend(rgb, 96 * light, 90 * light, 82 * light, mask);

        // Crisp subtle rim highlight
        const rimDist = Math.abs(v - 0.702);
        const rimAlpha = (1 - smoothstep(0.001, 0.007, rimDist)) *
          (1 - smoothstep(0.198, 0.212, dx));
        blend(rgb, 198, 188, 174, rimAlpha * 0.55);
      }

      // Subtle flat foot ring
      if (v >= 0.848 && v <= 0.862) {
        const footW = 0.095;
        const dx = Math.abs(u - 0.5);
        const mask = (1 - smoothstep(footW - 0.003, footW + 0.003, dx)) *
          smoothstep(0.848, 0.852, v) * (1 - smoothstep(0.858, 0.862, v));
        blend(rgb, 36, 32, 28, mask);
      }

      const off = y * (size * 3 + 1) + 1 + x * 3;
      raw[off] = Math.round(clamp(rgb[0], 0, 255));
      raw[off + 1] = Math.round(clamp(rgb[1], 0, 255));
      raw[off + 2] = Math.round(clamp(rgb[2], 0, 255));
    }
  }

  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(size), u32(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  writeFileSync(`icons/app-${n}.png`, renderIcon(n));
}
console.log('Generated incense-timer icons: 180, 192, 512');
