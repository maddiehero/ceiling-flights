import type { FlightTrackMap, Track } from '../services/flightState';
import { interpolatePosition } from '../services/flightState';

// Airline logos by ICAO code from https://github.com/sexym0nk3y/airline-logos
const LOGO_URL = (icao: string) => `https://raw.githubusercontent.com/sexym0nk3y/airline-logos/main/logos/${icao}.png`;

// Commercial callsigns look like "UAL123": 3-letter airline ICAO code + flight number.
const airlineFromCallsign = (callsign: string): string | undefined => {
  const match = /^([A-Z]{3})\d/.exec(callsign);
  return match ? match[1] : undefined;
};

export type LabelSpot = { x: number; y: number; dimmed?: boolean; priority?: number };

type LabelEls = {
  root: HTMLDivElement;
  logo: HTMLImageElement;
  flight: HTMLDivElement;
  route: HTMLDivElement;
  key: string;
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  return node;
};

const formatAltitude = (ft?: number): string =>
  ft === undefined ? '' : ft < 100 ? 'on ground' : `${Math.round(ft / 100) * 100} ft`.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export class FlightLabels {
  private container: HTMLDivElement;
  private labels = new Map<string, LabelEls>();

  constructor(parent: HTMLElement) {
    this.container = el('div', 'flight-labels');
    parent.appendChild(this.container);
  }

  private render(track: Track, label: LabelEls): void {
    const airline = track.route?.airlineIcao ?? airlineFromCallsign(track.name);
    const from = track.route?.from;
    const to = track.route?.to;
    const key = [track.name, airline, from?.city, to?.city, Math.round((track.altitudeFt ?? 0) / 100)].join('|');
    if (key === label.key) return;
    label.key = key;

    if (airline && label.logo.dataset.airline !== airline) {
      label.logo.dataset.airline = airline;
      label.logo.style.display = 'none';
      label.logo.src = LOGO_URL(airline);
    } else if (!airline) {
      label.logo.removeAttribute('src');
      label.logo.dataset.airline = '';
      label.logo.style.display = 'none';
    }

    const altitude = formatAltitude(track.altitudeFt);
    label.flight.textContent = altitude ? `${track.name}  ·  ${altitude}` : track.name;

    label.route.replaceChildren();
    if (from && to) {
      const make = (a: { city: string; code: string }) => {
        const span = el('span', 'flight-label__city');
        span.textContent = a.city;
        if (a.code && a.code !== a.city) {
          const code = el('span', 'flight-label__code');
          code.textContent = ` ${a.code}`;
          span.appendChild(code);
        }
        return span;
      };
      const arrow = el('span', 'flight-label__arrow');
      arrow.textContent = ' ✈ ';
      label.route.append(make(from), arrow, make(to));
      label.route.style.display = '';
    } else {
      label.route.style.display = 'none';
    }
  }

  /** project returns where a label's plane is on screen, or null to hide it. */
  update(
    project: (track: Track, lat: number, lon: number) => LabelSpot | null,
    tracks: FlightTrackMap,
    nowMs: number,
    pollMs: number
  ): void {
    for (const [id, label] of this.labels) {
      if (!tracks.has(id)) {
        label.root.remove();
        this.labels.delete(id);
      }
    }

    const placed: Array<{ priority: number; label: LabelEls; x: number; y: number; w: number; h: number }> = [];
    for (const track of tracks.values()) {
      let label = this.labels.get(track.id);
      if (!label) {
        const root = el('div', 'flight-label');
        const logo = el('img', 'flight-label__logo');
        logo.alt = '';
        logo.style.display = 'none';
        logo.onload = () => (logo.style.display = '');
        logo.onerror = () => (logo.style.display = 'none');
        const text = el('div', 'flight-label__text');
        const flight = el('div', 'flight-label__flight');
        const route = el('div', 'flight-label__route');
        text.append(flight, route);
        root.append(logo, text);
        this.container.appendChild(root);
        label = { root, logo, flight, route, key: '' };
        this.labels.set(track.id, label);
      }
      this.render(track, label);
      const { lat, lon } = interpolatePosition(track, nowMs, pollMs);
      const point = project(track, lat, lon);
      if (!point) {
        label.root.style.display = 'none';
        continue;
      }
      label.root.style.display = '';
      label.root.style.opacity = point.dimmed ? '0.5' : '1';
      // Flip the label to the left of the plane near the right edge so it stays on screen.
      const w = label.root.offsetWidth;
      const h = label.root.offsetHeight;
      const onLeft = point.x + 18 + w > this.container.clientWidth - 8;
      const x = onLeft ? point.x - 18 - w : point.x + 18;
      const y = point.y - 18;
      placed.push({ priority: point.priority ?? 0, label, x, y, w, h });
    }

    // Most important labels first; a label that would cover one already shown is hidden
    // (its plane still shows).
    placed.sort((p, q) => q.priority - p.priority);
    const shown: typeof placed = [];
    for (const item of placed) {
      const overlaps = shown.some(
        (o) => item.x < o.x + o.w + 4 && item.x + item.w + 4 > o.x && item.y < o.y + o.h + 4 && item.y + item.h + 4 > o.y
      );
      if (overlaps) {
        item.label.root.style.visibility = 'hidden';
        continue;
      }
      shown.push(item);
      item.label.root.style.visibility = '';
      item.label.root.style.transform = `translate(${Math.round(item.x)}px, ${Math.round(item.y)}px)`;
    }
  }

  destroy(): void {
    this.container.remove();
    this.labels.clear();
  }
}
