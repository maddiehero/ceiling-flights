// Top-down airplane silhouette pointing north (heading 0°), drawn once onto a canvas.
// Path: Material Design "flight" icon (Apache-2.0), 24x24 viewBox.
export const PLANE_PATH =
  'M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z';

export const PLANE_ICON_ID = 'plane-icon';

export const createPlaneImage = (sizePx = 64): ImageData | null => {
  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const scale = sizePx / 24;
  ctx.scale(scale, scale);
  // Centre the path (its body spans x 2..21, y 2..22) on the canvas.
  ctx.translate(0.5, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fill(new Path2D(PLANE_PATH));
  return ctx.getImageData(0, 0, sizePx, sizePx);
};
