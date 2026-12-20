import type {Material} from './preferences';

export type LensMaps = {map: string; reflection: string; scale: number};

// CSS pixel distances fitted to the phase of horizontal and vertical gratings
// behind NSGlassEffectView. The bend saturates on panels, not on small buttons.
function lensProfile(shortSide: number, radius: number, material: Material) {
  const clear = material === 'clear';
  const peak = clear
    ? Math.min(49, .52 * shortSide + .4)
    : Math.min(34.6, .307 * shortSide + .2) + 7.3 * Math.min(1, Math.max(0, (shortSide - 69) / 55));
  const bevel = clear
    ? Math.min(19.7, Math.max(1, .366 * shortSide - .45))
    : Math.min(20, .247 * shortSide + .78);
  const normalRadius = Math.min(shortSide / 2, radius * 1.52);
  return {peak, bevel, normalRadius, radial: !clear && shortSide > 64, falloff: clear ? 1.9 : 2.15};
}

// Relative specular intensity, sampled every half point starting at the
// center of the outermost Retina pixel.
const reflection = [1, .53, .18, .13, .099, .079, .063, .051, .041, .033, .025, .020, .015, .01, .005, 0];

function reflectionAt(depth: number) {
  const index = Math.max(0, depth * 2 - .5);
  if (index >= reflection.length - 1) return 0;
  const lower = Math.floor(index);
  return reflection[lower] + (reflection[lower + 1] - reflection[lower]) * (index - lower);
}

export function createDisplacementMap(width: number, height: number, radius: number, material: Material): LensMaps | undefined {
  const shortSide = Math.min(width, height);
  const {peak, bevel, normalRadius, radial, falloff} = lensProfile(shortSide, radius, material);
  const clear = material === 'clear';
  const strength = clear ? 1.08 : 1 + Math.min(.25, Math.max(0, (175 - shortSide) / 475));
  // Preserve half-point sampling on controls and cap the cost of large panels.
  const density = Math.min(2, Math.sqrt(384_000 / (width * height)), 2048 / width, 1536 / height);
  const cols = Math.max(1, Math.round(width * density));
  const rows = Math.max(1, Math.round(height * density));
  const canvas = new OffscreenCanvas(cols, rows);
  const context = canvas.getContext('2d', {willReadFrequently: true});
  const output = document.createElement('canvas');
  const encoder = output.getContext('bitmaprenderer');
  if (!context || !encoder) return;
  const image = context.createImageData(cols, rows);
  const pixels = new Uint32Array(image.data.buffer);
  const highlights = context.createImageData(cols, rows);
  const specular = new Uint32Array(highlights.data.buffer);
  const span = Math.max(normalRadius, bevel, 8);
  const cornerCols = Math.min(Math.ceil(cols / 2), Math.ceil(span * cols / width) + 1);
  const halfRows = Math.ceil(rows / 2);
  const endY = radial ? halfRows : Math.min(halfRows, Math.ceil(span * rows / height) + 1);

  // Mirror one quadrant. Along straight edges only the distance changes,
  // except for large Regular surfaces that also pull towards their center.
  for (let row = 0; row < endY; row++) {
    const y = (row + .5) * height / rows;
    const top = row * cols;
    const bottom = (rows - 1 - row) * cols;
    const endX = radial && y < bevel ? Math.ceil(cols / 2) : cornerCols;
    for (let col = 0; col < endX; col++) {
      const x = (col + .5) * width / cols;
      const qx = Math.max(radius - x, 0);
      const qy = Math.max(radius - y, 0);
      const depth = qx && qy ? radius - Math.sqrt(qx * qx + qy * qy) : Math.min(x, y);
      const nx = Math.max(normalRadius - x, 0);
      const ny = Math.max(normalRadius - y, 0);
      const length = Math.sqrt(nx * nx + ny * ny);
      const ux = length ? nx / length : Number(x < y);
      const uy = length ? ny / length : Number(x >= y);
      const rx = radial ? ux + .8 * (1 - 2 * x / width) : ux;
      const ry = radial ? uy + .8 * (1 - 2 * y / height) : uy;
      const unit = radial ? 1 / Math.sqrt(rx * rx + ry * ry) : 1;
      // The inner part of the curved bevel stays refractive longer than
      // the straight edge. Taper across the join to keep the normal smooth.
      const corner = radius > 0 ? Math.max(0, Math.min(1, (1.34 - Math.max(x, y) / radius) / .54)) : 0;
      const turn = Math.max(0, depth - 1.5);
      const offset = Math.min(.14 * Math.max(0, depth), .21 * turn * turn / Math.max(radius, .5 * bevel));
      const t = Math.max(0, (depth - corner * offset) / bevel);
      const crest = clear ? (.99 + .09 * Math.max(0, 1 - Math.max(0, depth) / 1.45)) / strength : 1;
      const bend = t < 1 ? 127.5 * crest * (1 - t) ** 1.62 / (1 + falloff * t) : 0;

      // Store X as neutral gray and Y as alpha. A display conversion (e.g.
      // sRGB to P3) would mix independent R/G offsets. Even alpha makes
      // neutral X representable after Chromium premultiplies the pixels.
      const gray = Math.round(127.5 + rx * unit * bend);
      const alpha = Math.min(250, 128 + 2 * Math.round(ry * unit * bend / 2));
      const right = cols - 1 - col;
      const leftValue = gray * 0x010101;
      const rightValue = (255 - gray) * 0x010101;
      pixels[top + col] = leftValue | (alpha << 24);
      pixels[top + right] = rightValue | (alpha << 24);
      pixels[bottom + col] = leftValue | ((256 - alpha) << 24);
      pixels[bottom + right] = rightValue | ((256 - alpha) << 24);

      const intensity = Math.round(255 * reflectionAt(depth) * uy ** 4);
      const light = 0xff000000 | (intensity * 0x010101);
      specular[top + col] = specular[top + right] = light;
      specular[bottom + col] = specular[bottom + right] = light;
    }
    if (2 * endX < cols) {
      pixels.fill(pixels[top + endX - 1], top + endX, top + cols - endX);
      pixels.fill(pixels[bottom + endX - 1], bottom + endX, bottom + cols - endX);
      specular.fill(specular[top + endX - 1], top + endX, top + cols - endX);
      specular.fill(specular[bottom + endX - 1], bottom + endX, bottom + cols - endX);
    }
  }
  for (let row = endY; row < rows - endY; row++) {
    pixels.copyWithin(row * cols, (endY - 1) * cols, endY * cols);
  }
  if (2 * endY < rows) specular.fill(0xff000000, endY * cols, (rows - endY) * cols);

  context.putImageData(image, 0, 0);
  // Transfer CPU pixels directly. Creating the first software-backed 2D
  // context on a DOM canvas blocks Chromium's first paint on macOS.
  output.width = cols;
  output.height = rows;
  encoder.transferFromImageBitmap(canvas.transferToImageBitmap());
  const map = output.toDataURL();
  // The glint varies rapidly only along Y. A narrow separate texture keeps
  // that detail and avoids evaluating the displacement input a second time.
  context.putImageData(highlights, 0, 0);
  const strip = new OffscreenCanvas(Math.ceil(cols / 6), rows);
  const buffer = strip.getContext('2d', {willReadFrequently: true});
  if (!buffer) return;
  buffer.drawImage(canvas, 0, 0, strip.width, strip.height);
  output.width = strip.width;
  encoder.transferFromImageBitmap(strip.transferToImageBitmap());
  return {map, reflection: output.toDataURL(), scale: 2 * peak * strength};
}
