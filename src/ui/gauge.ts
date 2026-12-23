import {
  clamp,
  DIAL_START_ANGLE,
  DIAL_SWEEP_ANGLE,
  MAX_SPEED_KMH,
  speedToAngle,
} from '../lib/pace';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CX = 300;
const CY = 300;
const ARC_RADIUS = 183;
const LABEL_RADIUS = 216;
const HOT_ZONE_KMH = 100;

function polar(radius: number, angleDeg: number): [number, number] {
  const angleRad = (angleDeg * Math.PI) / 180;
  return [CX + radius * Math.cos(angleRad), CY + radius * Math.sin(angleRad)];
}

/** SVG arc path following the dial clockwise from startDeg to endDeg. */
function arcPath(radius: number, startDeg: number, endDeg: number): string {
  const [sx, sy] = polar(radius, startDeg);
  const [ex, ey] = polar(radius, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Record<string, string>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }
  return node;
}

export interface GaugeController {
  setSpeed(speedKmh: number): void;
}

export function initGauge(svg: SVGSVGElement): GaugeController {
  const ticks = svg.querySelector<SVGGElement>('#ticks');
  const labels = svg.querySelector<SVGGElement>('#labels');
  const needle = svg.querySelector<SVGGElement>('#needle');
  const arc = svg.querySelector<SVGPathElement>('#speedArc');
  const track = svg.querySelector<SVGPathElement>('#speedTrack');

  if (!ticks || !labels || !needle || !arc || !track) {
    throw new Error('Gauge SVG is missing required elements.');
  }

  track.setAttribute('d', arcPath(ARC_RADIUS, DIAL_START_ANGLE, DIAL_START_ANGLE + DIAL_SWEEP_ANGLE));

  for (let speed = 0; speed <= MAX_SPEED_KMH; speed += 5) {
    const major = speed % 20 === 0;
    const hot = speed >= HOT_ZONE_KMH;
    const angle = DIAL_START_ANGLE + (speed / MAX_SPEED_KMH) * DIAL_SWEEP_ANGLE;
    const [x1, y1] = polar(major ? 245 : 256, angle);
    const [x2, y2] = polar(269, angle);

    const tick = svgEl('line', {
      x1: x1.toFixed(2),
      y1: y1.toFixed(2),
      x2: x2.toFixed(2),
      y2: y2.toFixed(2),
      class: `tick ${major ? 'tick-major' : 'tick-minor'}${hot ? ' tick-hot' : ''}`,
      'stroke-linecap': 'round',
    });
    ticks.appendChild(tick);

    if (major) {
      const [lx, ly] = polar(LABEL_RADIUS, angle);
      const label = svgEl('text', {
        x: lx.toFixed(2),
        y: ly.toFixed(2),
        class: `tick-label${hot ? ' tick-label-hot' : ''}`,
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
      });
      label.textContent = String(speed);
      labels.appendChild(label);
    }
  }

  // Rest the needle at zero before the first animation frame.
  needle.setAttribute('transform', `rotate(${speedToAngle(0).toFixed(2)} ${CX} ${CY})`);

  return {
    setSpeed(speedKmh: number): void {
      const clamped = clamp(speedKmh, 0, MAX_SPEED_KMH);
      const angle = speedToAngle(clamped);
      needle.setAttribute('transform', `rotate(${angle.toFixed(2)} ${CX} ${CY})`);
      arc.setAttribute('d', clamped <= 0.05 ? '' : arcPath(ARC_RADIUS, DIAL_START_ANGLE, angle));
    },
  };
}
