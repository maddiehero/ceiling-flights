# Ceiling Flights

> **Mac:** [download the app](https://github.com/maddiehero/ceiling-flights/releases/latest/download/Ceiling-Flights.dmg), then follow [INSTALL-MAC.md](INSTALL-MAC.md).
>
> **Windows:** [download the installer](https://github.com/maddiehero/ceiling-flights/releases/latest/download/Ceiling-Flights-Setup.exe), then follow [INSTALL-WINDOWS.md](INSTALL-WINDOWS.md).

Ambient flight tracker for ceiling projectors — real-time ADS-B aircraft rendered on a dark vector map.

## Features

- Electron + React + MapLibre GL with smooth lerp animation
- **Ceiling view**: what you'd see looking up from home (AR-style projection onto a flat ceiling, east/west mirrored, rotatable to true north). **Map view** with `V`.
- Live ADS-B data from [adsb.fi](https://adsb.fi) open data (personal, non-commercial use), with [adsb.lol](https://adsb.lol) as a fallback
- Flight routes and airports from [Virtual Radar Server standing data](https://github.com/vradarserver/standing-data) (CC0)
- Airline logos from [sexym0nk3y/airline-logos](https://github.com/sexym0nk3y/airline-logos)
- Location modes: `Random`, `IP`, and `Manual` with persisted settings
- Glass-panel control overlay with keyboard shortcuts (`S` panel / `V` view / `R` rotate / `M` map tiles / `F` fullscreen)
- Fullscreen toggle, configurable zoom, map tile on/off
- Cross-platform: macOS, Windows, Linux

## Quick start

```bash
pnpm install
pnpm dev
```

## Commands

```bash
pnpm lint       # ESLint
pnpm test       # Vitest
pnpm build      # Production build
```

## Packaging

```bash
pnpm package:mac
pnpm package:win
pnpm package:linux
```

## DevTools

DevTools are opt-in in development:

```bash
CEILING_FLIGHTS_OPEN_DEVTOOLS=1 pnpm dev
```

## Architecture

- **main**: settings persistence, IP geolocation, ADS-B fetches
- **preload**: narrow typed bridge (`window.ceilingFlights`)
- **renderer**: map rendering, flight interpolation, UI (Mantine + MapLibre)

## Notes

- `IP` mode accuracy depends on ISP, VPN, and proxy routing.

## About

Built by [Raj](https://github.com/Raj-R1) — vibe coded with ChatGPT Codex and Claude.
