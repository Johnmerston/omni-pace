import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = path.join(root, 'public');
const iconsDir = path.join(publicDir, 'icons');

const SIZE = 512;
const C = 256;
const SWEEP_START = 135;
const SWEEP_TOTAL = 270;

function polar(radius, angleDeg) {
  const a = (angleDeg * Math.PI) / 180;
  return [C + radius * Math.cos(a), C + radius * Math.sin(a)];
}

function f(n) {
  return Number(n.toFixed(2));
}

function arc(radius, from, to) {
  const [sx, sy] = polar(radius, from);
  const [ex, ey] = polar(radius, to);
  return `M ${f(sx)} ${f(sy)} A ${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${f(ex)} ${f(ey)}`;
}

function makeTicks() {
  const ticks = [];
  let minor = '';
  let major = '';
  let hot = '';
  for (let speed = 0; speed <= 120; speed += 10) {
    const angle = SWEEP_START + (speed / 120) * SWEEP_TOTAL;
    const isMajor = speed % 20 === 0;
    const [x1, y1] = polar(isMajor ? 186 : 194, angle);
    const [x2, y2] = polar(205, angle);
    const line = `<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" />`;
    if (speed >= 80) hot += line;
    else if (isMajor) major += line;
    else minor += line;
  }
  ticks.push(`<g fill="none" stroke="#f4f0e7" stroke-linecap="round">${major}</g>`);
  ticks.push(`<g fill="none" stroke="#f4f0e7" stroke-opacity=".58" stroke-linecap="round" stroke-width="8">${minor}</g>`);
  ticks.push(`<g fill="none" stroke="#ff8a4d" stroke-linecap="round">${hot}</g>`);
  return ticks.join('\n    ');
}

const activeEnd = SWEEP_START + (82 / 120) * SWEEP_TOTAL; // 319.5 deg
const needleAngle = activeEnd;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <defs>
    <radialGradient id="bg" cx="28%" cy="96%" r="96%">
      <stop offset="0" stop-color="#2a1609" />
      <stop offset=".36" stop-color="#11151c" />
      <stop offset="1" stop-color="#06090d" />
    </radialGradient>
    <radialGradient id="teal" cx="90%" cy="0%" r="62%">
      <stop offset="0" stop-color="#1f8f88" stop-opacity=".34" />
      <stop offset="1" stop-color="#1f8f88" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="amber" cx="0%" cy="100%" r="72%">
      <stop offset="0" stop-color="#ff7a1f" stop-opacity=".4" />
      <stop offset="1" stop-color="#ff7a1f" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="arc" x1="120" y1="400" x2="410" y2="130" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffb347" />
      <stop offset=".55" stop-color="#ff7a1f" />
      <stop offset="1" stop-color="#ff4b32" />
    </linearGradient>
    <radialGradient id="disc" cx="35%" cy="25%" r="88%">
      <stop offset="0" stop-color="#253426" />
      <stop offset=".46" stop-color="#101811" />
      <stop offset="1" stop-color="#070b08" />
    </radialGradient>
    <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%">
      <feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#000" flood-opacity=".55" />
    </filter>
    <filter id="glowAmber" x="-40%" y="-40%" width="180%" height="180%">
      <feDropShadow dx="0" dy="0" stdDeviation="9" flood-color="#ff7a1f" flood-opacity=".6" />
    </filter>
    <filter id="glowLime" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="0" stdDeviation="12" flood-color="#d6ff5c" flood-opacity=".34" />
    </filter>
  </defs>

  <rect width="512" height="512" fill="url(#bg)" />
  <rect width="512" height="512" fill="url(#teal)" />
  <rect width="512" height="512" fill="url(#amber)" />

  <g filter="url(#shadow)">
    <circle cx="256" cy="256" r="176" fill="#070b10" fill-opacity=".55" stroke="#ffffff" stroke-opacity=".07" stroke-width="2" />
  </g>

  <path d="${arc(168, SWEEP_START, SWEEP_START + SWEEP_TOTAL)}" fill="none" stroke="#25303b" stroke-width="18" stroke-linecap="round" />
  <path d="${arc(168, SWEEP_START, activeEnd)}" fill="none" stroke="url(#arc)" stroke-width="18" stroke-linecap="round" filter="url(#glowAmber)" />

  ${makeTicks()}

  <g transform="rotate(${f(needleAngle)} 256 256)" filter="url(#glowAmber)">
    <path d="M 350 247.5 L 435 256 L 350 264.5 Z" fill="#f7f2e8" />
  </g>

  <g filter="url(#glowLime)">
    <circle cx="256" cy="256" r="88" fill="url(#disc)" stroke="#d6ff5c" stroke-opacity=".72" stroke-width="4" />
    <circle cx="256" cy="256" r="76" fill="none" stroke="#d6ff5c" stroke-opacity=".13" stroke-width="2" />
  </g>

  <!-- vector "1:00" — no font dependency -->
  <g fill="none" stroke="#d6ff5c" stroke-width="11" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 219 243 L 207 253 L 207 276" />
    <rect x="246" y="234" width="23" height="42" rx="11.5" />
    <rect x="278" y="234" width="23" height="42" rx="11.5" />
  </g>
  <g fill="#d6ff5c">
    <circle cx="230" cy="250" r="5.5" />
    <circle cx="230" cy="266" r="5.5" />
  </g>
</svg>
`;

await mkdir(iconsDir, { recursive: true });
await writeFile(path.join(publicDir, 'icon.svg'), svg, 'utf8');

const png = sharp(Buffer.from(svg));
await Promise.all([
  png.clone().resize(192, 192).png().toFile(path.join(iconsDir, 'icon-192.png')),
  png.clone().resize(512, 512).png().toFile(path.join(iconsDir, 'icon-512.png')),
  png.clone().resize(512, 512).png().toFile(path.join(iconsDir, 'icon-maskable-512.png')),
  png.clone().resize(180, 180).png().toFile(path.join(iconsDir, 'apple-touch-icon.png')),
]);

console.log('Generated icon.svg, icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png');
