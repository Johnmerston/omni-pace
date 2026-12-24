const CX = 100;
const CY = 125;

function baton(index: number): string {
  if (index === 3) return ''; // date window sits at 3 o'clock
  const angle = index * 30;
  if (index === 0) {
    // Double baton at twelve, like a dress watch.
    return `
      <g transform="rotate(${angle} ${CX} ${CY})">
        <rect x="96.1" y="77.5" width="3.1" height="15" rx="1.55" class="watch-index" />
        <rect x="100.8" y="77.5" width="3.1" height="15" rx="1.55" class="watch-index" />
      </g>`;
  }
  return `
    <g transform="rotate(${angle} ${CX} ${CY})">
      <rect x="98.1" y="78.5" width="3.8" height="14" rx="1.9" class="watch-index" />
    </g>`;
}

function buildWatchMarkup(): string {
  const indices = Array.from({ length: 12 }, (_, i) => baton(i)).join('');
  const rays = Array.from({ length: 56 }, (_, i) => {
    const a = (i / 56) * Math.PI * 2;
    const x1 = CX + Math.cos(a) * 23;
    const y1 = CY + Math.sin(a) * 23;
    const x2 = CX + Math.cos(a) * 78;
    const y2 = CY + Math.sin(a) * 78;
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" />`;
  }).join('');

  return `
  <svg viewBox="0 0 200 246" class="watch-svg" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="watch-steel" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" class="watch-stop-steel-1" />
        <stop offset="22%" class="watch-stop-steel-2" />
        <stop offset="52%" class="watch-stop-steel-3" />
        <stop offset="78%" class="watch-stop-steel-1" />
        <stop offset="100%" class="watch-stop-steel-2" />
      </linearGradient>
      <linearGradient id="watch-case" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" class="watch-stop-case-1" />
        <stop offset="36%" class="watch-stop-case-2" />
        <stop offset="68%" class="watch-stop-case-3" />
        <stop offset="100%" class="watch-stop-case-2" />
      </linearGradient>
      <linearGradient id="watch-bezel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" class="watch-stop-bezel-1" />
        <stop offset="46%" class="watch-stop-bezel-2" />
        <stop offset="100%" class="watch-stop-bezel-3" />
      </linearGradient>
      <radialGradient id="watch-dial" cx="34%" cy="24%" r="88%">
        <stop offset="0%" class="watch-stop-dial-1" />
        <stop offset="48%" class="watch-stop-dial-2" />
        <stop offset="100%" class="watch-stop-dial-3" />
      </radialGradient>
      <linearGradient id="watch-index" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" class="watch-stop-index-1" />
        <stop offset="100%" class="watch-stop-index-2" />
      </linearGradient>
      <linearGradient id="watch-hand" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" class="watch-stop-hand-1" />
        <stop offset="50%" class="watch-stop-hand-2" />
        <stop offset="100%" class="watch-stop-hand-1" />
      </linearGradient>
      <linearGradient id="watch-glass" x1="0" y1="0" x2="0.85" y2="1">
        <stop offset="0%" stop-color="#ffffff" stop-opacity=".28" />
        <stop offset="42%" stop-color="#ffffff" stop-opacity=".06" />
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
      </linearGradient>
      <clipPath id="watch-dial-clip">
        <rect x="45" y="69" width="110" height="112" rx="27" />
      </clipPath>
    </defs>

    <!-- integrated steel bracelet -->
    <g class="watch-bracelet">
      ${[0, 18, 36].map((y, row) => {
        const widths = row === 1 ? [25, 35, 25] : [29, 31, 29];
        const gap = 2.4;
        const total = widths[0] + widths[1] + widths[2] + gap * 2;
        const start = (200 - total) / 2;
        let x = start;
        const cells = widths
          .map((w) => {
            const rect = `<rect x="${x.toFixed(1)}" y="${y}" width="${w}" height="${row === 2 ? 19 : 16}" rx="4.2" fill="url(#watch-steel)" stroke="var(--watch-bracelet-gap)" stroke-width="1" />`;
            x += w + gap;
            return rect;
          })
          .join('');
        return cells;
      }).join('')}
      <rect x="47" y="53" width="106" height="13" rx="5" fill="url(#watch-steel)" stroke="var(--watch-bracelet-gap)" stroke-width="1" />
      <rect x="47" y="188" width="106" height="15" rx="5" fill="url(#watch-steel)" stroke="var(--watch-bracelet-gap)" stroke-width="1" />
      ${[201, 220, 237].map((y, row) => {
        const widths = row === 1 ? [25, 35, 25] : [29, 31, 29];
        const gap = 2.4;
        const total = widths[0] + widths[1] + widths[2] + gap * 2;
        let x = (200 - total) / 2;
        return widths
          .map((w) => {
            const rect = `<rect x="${x.toFixed(1)}" y="${y}" width="${w}" height="${row === 0 ? 17 : 15}" rx="4.2" fill="url(#watch-steel)" stroke="var(--watch-bracelet-gap)" stroke-width="1" />`;
            x += w + gap;
            return rect;
          })
          .join('');
      }).join('')}
    </g>

    <!-- crown -->
    <g class="watch-crown">
      <rect x="177" y="108" width="12" height="27" rx="4.5" fill="url(#watch-steel)" stroke="var(--watch-bracelet-gap)" stroke-width="1" />
      ${[182, 185.5, 189].map((x) => `<line x1="${x}" y1="113" x2="${x}" y2="130" stroke="var(--watch-crown-groove)" stroke-width="1.1" stroke-linecap="round" />`).join('')}
    </g>

    <!-- cushion case -->
    <g class="watch-case">
      <rect x="22" y="46" width="156" height="158" rx="43" fill="url(#watch-case)" stroke="var(--watch-case-edge)" stroke-width="1.6" />
      <rect x="26" y="50" width="148" height="150" rx="40" fill="none" stroke="var(--watch-case-highlight)" stroke-width="1.1" opacity=".65" />
      <rect x="33" y="57" width="134" height="136" rx="35" fill="url(#watch-bezel)" stroke="var(--watch-bezel-edge)" stroke-width="1.3" />
      <rect x="45" y="69" width="110" height="112" rx="27" fill="url(#watch-dial)" stroke="var(--watch-dial-edge)" stroke-width="1.5" />

      <!-- sunburst rays + glass -->
      <g clip-path="url(#watch-dial-clip)">
        <g class="watch-rays">${rays}</g>
        <ellipse cx="76" cy="98" rx="56" ry="37" fill="url(#watch-glass)" transform="rotate(-18 76 98)" />
        <rect x="45" y="69" width="110" height="112" rx="27" fill="none" stroke="var(--watch-dial-inner)" stroke-width="2" opacity=".6" />
      </g>

      ${indices}

      <!-- date window -->
      <g class="watch-date">
        <rect x="125.6" y="117.6" width="21" height="15.4" rx="3" fill="url(#watch-index)" stroke="var(--watch-date-edge)" stroke-width="1" />
        <rect x="127.2" y="119.2" width="17.8" height="12.2" rx="1.9" fill="var(--watch-date-bg)" />
        <text id="watchDate" x="136.1" y="125.5" text-anchor="middle" dominant-baseline="central" class="watch-date-text">24</text>
      </g>

      <text x="100" y="100" text-anchor="middle" class="watch-brand">OMNI</text>
      <text x="100" y="106.6" text-anchor="middle" class="watch-brand-sub">AUTO</text>

      <!-- hands -->
      <g id="watchHour" class="watch-hand">
        <path d="M 97.7 131.5 L 100 95.5 L 102.3 131.5 Z" fill="url(#watch-hand)" />
      </g>
      <g id="watchMinute" class="watch-hand">
        <path d="M 98.3 132.5 L 100 83.5 L 101.7 132.5 Z" fill="url(#watch-hand)" />
      </g>
      <g id="watchSecond" class="watch-second">
        <line x1="100" y1="139" x2="100" y2="82" />
        <circle cx="100" cy="136.5" r="2.1" />
      </g>
      <circle cx="100" cy="125" r="4.4" fill="url(#watch-hand)" stroke="var(--watch-pin-edge)" stroke-width="1" />
      <circle cx="100" cy="125" r="1.35" fill="var(--watch-pin)" />
    </g>
  </svg>`;
}

/** Mount a live analog watch face into `container`. Time is local device time. */
export function initWatch(container: HTMLElement): void {
  container.innerHTML = buildWatchMarkup();

  const hourHand = container.querySelector<SVGGElement>('#watchHour');
  const minuteHand = container.querySelector<SVGGElement>('#watchMinute');
  const secondHand = container.querySelector<SVGGElement>('#watchSecond');
  const dateText = container.querySelector<SVGTextElement>('#watchDate');

  const update = (): void => {
    const now = new Date();
    const seconds = now.getSeconds();
    const minutes = now.getMinutes();
    const hours = now.getHours() % 12;

    const secondAngle = seconds * 6;
    const minuteAngle = minutes * 6 + seconds * 0.1;
    const hourAngle = hours * 30 + minutes * 0.5 + seconds / 120;

    hourHand?.setAttribute('transform', `rotate(${hourAngle.toFixed(2)} ${CX} ${CY})`);
    minuteHand?.setAttribute('transform', `rotate(${minuteAngle.toFixed(2)} ${CX} ${CY})`);
    secondHand?.setAttribute('transform', `rotate(${secondAngle.toFixed(2)} ${CX} ${CY})`);
    if (dateText) dateText.textContent = String(now.getDate()).padStart(2, '0');

    container.setAttribute(
      'aria-label',
      `Analog clock, ${String(now.getHours()).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`,
    );
  };

  update();
  window.setInterval(update, 250);
}
