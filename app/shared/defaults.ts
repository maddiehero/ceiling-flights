import type { AppSettings } from './types';

export const DEFAULT_SETTINGS: AppSettings = {
  home: { lat: 25.2048, lon: 55.2708 },
  zoom: 10,
  showMap: true,
  locationMode: 'ip',
  viewMode: 'ceiling',
  ceilingRotationDeg: 0,
  skyEdgeDeg: 70
};
