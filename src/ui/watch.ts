/* Dial-only analog clock: cushion-square case, sunburst dial, date window
   and crown. No bracelet/strap — the face scales to fit its stage. */

const CX = 96;
const CY = 96;

function baton(index: number): string {
  if (index === 3) return ''; // date window sits at 3 o'clock
  const angle = index * 30;
  if (index === 0) {
    // Double baton at twelve, like a dress watch.
    return `
      <g transform="rotate(${angle} ${CX} ${CY})">
        <rect x="92.35" y="37.5" width="3.1" height="15" rx="1.55" class="watch-index" />
        <rect x="97.05" y="37.5" width="3.1" height="15" rx="1.55" class="watch-index" />
      </g>`;
  }
  return `
    <g transform="rotate(${angle} ${CX} ${CY})">
      <rect x="94.1" y="38.5" width="3.8" height="14" rx="1.9" class="watch-index" />
    </g>`;
}

function buildWatchMarkup(): string {
  const indices = Array.from({ length: 12 }, (_, i) => baton(i)).join('');
  const rays = Array.from({ length: 56 }, (_, i) => {
    const a = (i / 56) * Math.PI * 2;
    const x1 = CX + Math.cos(a) * 21;
    const y1 = CY + Math.sin(a) * 21;
    const x2 = CX + Math.cos(a) * 62;
    const y2 = CY + Math.sin(a) * 62;
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" />`;
  }).join('');

  return `
  <svg viewBox="0 0 200 200" class="watch-svg" aria-hidden="true" focusable="false">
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
        <rect x="32" y="32" width="128" height="128" rx="33" />
      </clipPath>
    </defs>

    <!-- crown -->
    <g class="watch-crown">
      <rect x="176" y="83" width="16" height="26" rx="4.5" fill="url(#watch-steel)" stroke="var(--watch-case-edge)" stroke-width="1" />
      ${[182, 186, 190].map((x) => `<line x1="${x}" y1="88" x2="${x}" y2="104" stroke="var(--watch-crown-groove)" stroke-width="1.1" stroke-linecap="round" />`).join('')}
    </g>

    <!-- cushion case -->
    <g class="watch-case">
      <rect x="8" y="8" width="176" height="176" rx="48" fill="url(#watch-case)" stroke="var(--watch-case-edge)" stroke-width="1.8" />
      <rect x="12.5" y="12.5" width="167" height="167" rx="45" fill="none" stroke="var(--watch-case-highlight)" stroke-width="1.1" opacity=".65" />
      <rect x="20" y="20" width="152" height="152" rx="42" fill="url(#watch-bezel)" stroke="var(--watch-bezel-edge)" stroke-width="1.4" />
      <rect x="32" y="32" width="128" height="128" rx="33" fill="url(#watch-dial)" stroke="var(--watch-dial-edge)" stroke-width="1.6" />

      <!-- sunburst rays + glass -->
      <g clip-path="url(#watch-dial-clip)">
        <g class="watch-rays">${rays}</g>
        <ellipse cx="72" cy="69" rx="56" ry="37" fill="url(#watch-glass)" transform="rotate(-18 72 69)" />
        <rect x="32" y="32" width="128" height="128" rx="33" fill="none" stroke="var(--watch-dial-inner)" stroke-width="2" opacity=".6" />
      </g>

      ${indices}

      <!-- date window -->
      <g class="watch-date">
        <rect x="124.6" y="87.8" width="22.6" height="16.4" rx="3" fill="url(#watch-index)" stroke="var(--watch-date-edge)" stroke-width="1" />
        <rect x="126.4" y="89.6" width="19" height="12.8" rx="2" fill="var(--watch-date-bg)" />
        <text id="watchDate" x="136" y="96.2" text-anchor="middle" dominant-baseline="central" class="watch-date-text">24</text>
      </g>

      <text x="96" y="66.5" text-anchor="middle" class="watch-brand">OMNI</text>
      <text x="96" y="73.6" text-anchor="middle" class="watch-brand-sub">AUTO</text>

      <!-- hands -->
      <g id="watchHour" class="watch-hand">
        <path d="M 93.6 102.4 L 96 68.5 L 98.4 102.4 Z" fill="url(#watch-hand)" />
      </g>
      <g id="watchMinute" class="watch-hand">
        <path d="M 94.3 103.6 L 96 56 L 97.7 103.6 Z" fill="url(#watch-hand)" />
      </g>
      <g id="watchSecond" class="watch-second">
        <line x1="96" y1="110" x2="96" y2="53.5" />
        <circle cx="96" cy="107.5" r="2.1" />
      </g>
      <circle cx="96" cy="96" r="4.4" fill="url(#watch-hand)" stroke="var(--watch-pin-edge)" stroke-width="1" />
      <circle cx="96" cy="96" r="1.35" fill="var(--watch-pin)" />
    </g>
  </svg>`;
}

/** Mount a live dial-only analog clock into `container`. Time is local device time. */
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
