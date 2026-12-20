import React from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import '@mantine/core/styles.css';
import 'maplibre-dist/maplibre-gl.css';
import App from './App';
import { debugLog } from './services/debugLog';
import { mantineTheme } from './theme/mantineTheme';

const GLOBAL_STYLES = `
  html, body, #root {
    margin: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #0a0b0d;
  }

  .maplibregl-map {
    width: 100%;
    height: 100%;
    background: #0a0b0d;
    filter: saturate(1.08) contrast(1.1) brightness(1.05);
  }

  .maplibregl-ctrl-bottom-right,
  .maplibregl-ctrl-bottom-left,
  .maplibregl-ctrl-top-right,
  .maplibregl-ctrl-top-left {
    display: none !important;
  }

  .flight-labels {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 2;
  }

  .flight-label {
    position: absolute;
    left: 0;
    top: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 10px 5px 6px;
    border-radius: 10px;
    background: rgba(12, 15, 22, 0.72);
    border: 1px solid rgba(255, 255, 255, 0.12);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
    color: #f6f8fb;
    font-family: 'Open Sans', system-ui, sans-serif;
    white-space: nowrap;
    will-change: transform;
  }

  .flight-label__logo {
    width: 34px;
    height: 34px;
    object-fit: contain;
    border-radius: 7px;
    background: #ffffff;
    padding: 2px;
  }

  .flight-label__flight {
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.04em;
  }

  .flight-label__route {
    font-size: 13px;
    font-weight: 600;
    color: #cfe3ff;
  }

  .flight-label__code {
    font-size: 11px;
    font-weight: 600;
    color: rgba(207, 227, 255, 0.6);
  }

  .flight-label__arrow {
    color: #ffd166;
  }

  @keyframes pulse-dot {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.28; }
  }
`;

// Capture top-level errors to keep debugging possible in packaged builds.
window.addEventListener('error', (event) => {
  debugLog('runtime', 'Unhandled window error', {
    message: event.message,
    source: event.filename,
    line: event.lineno,
    column: event.colno
  });
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason instanceof Error ? event.reason.message : String(event.reason);
  debugLog('runtime', 'Unhandled promise rejection', { reason });
});

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MantineProvider
      theme={mantineTheme}
      forceColorScheme="dark"
      withCssVariables
      cssVariablesSelector=":root"
    >
      <style>{GLOBAL_STYLES}</style>
      <App />
    </MantineProvider>
  </React.StrictMode>
);
