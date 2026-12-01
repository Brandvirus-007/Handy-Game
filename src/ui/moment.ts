/*
 * Share card for the best moment of a run: the photo on top, the game's name, what happened, score and
 * wave below, and – when there is one – the code a friend can use to play the same run.
 */

export interface MomentCard {
  photo: string;
  caption: string;
  score: string;
  detail: string;
  code: string | null;
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/** Shrinks the font until the text fits into `max` pixels. */
function fitText(g: CanvasRenderingContext2D, text: string, weight: number, size: number, font: string, max: number): void {
  let s = size;
  g.font = `${weight} ${s}px ${font}`;
  while (s > 18 && g.measureText(text).width > max) {
    s -= 2;
    g.font = `${weight} ${s}px ${font}`;
  }
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** Builds the 1080 × 1350 picture (JPEG data URL). */
export async function composeMomentCard(c: MomentCard): Promise<string> {
  await document.fonts?.ready;
  const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
  const img = await loadImage(c.photo);
  const W = 1080;
  const H = 1350;
  const pad = 60;
  const size = W - pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#120c33');
  bg.addColorStop(1, '#05040c');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Photo with rounded corners and a soft cyan frame.
  g.save();
  g.shadowColor = 'rgba(125, 249, 255, 0.35)';
  g.shadowBlur = 40;
  roundRect(g, pad, pad, size, size, 40);
  g.fillStyle = '#05040c';
  g.fill();
  g.restore();
  g.save();
  roundRect(g, pad, pad, size, size, 40);
  g.clip();
  g.drawImage(img, pad, pad, size, size);
  g.restore();
  roundRect(g, pad, pad, size, size, 40);
  g.strokeStyle = 'rgba(125, 249, 255, 0.45)';
  g.lineWidth = 3;
  g.stroke();

  const top = pad + size + 108;
  const half = (W - pad * 2) * 0.58;
  // Left: name of the game and what happened.
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  const title = g.createLinearGradient(pad, 0, pad + 440, 0);
  title.addColorStop(0, '#ffffff');
  title.addColorStop(0.5, '#a8fbff');
  title.addColorStop(1, '#c9a2ff');
  g.font = `800 66px ${font}`;
  g.fillStyle = title;
  g.fillText('LUMEN LOOP', pad, top);
  fitText(g, c.caption, 600, 36, font, half);
  g.fillStyle = '#d9d4ff';
  g.fillText(c.caption, pad, top + 60);

  // Right: score and wave.
  g.textAlign = 'right';
  fitText(g, c.score, 800, 64, font, W - pad * 2 - half - 20);
  g.fillStyle = '#ffd166';
  g.fillText(c.score, W - pad, top);
  g.font = `600 32px ${font}`;
  g.fillStyle = '#9d97c9';
  g.fillText(c.detail, W - pad, top + 60);

  if (c.code) {
    g.textAlign = 'left';
    fitText(g, c.code, 600, 28, font, W - pad * 2);
    g.fillStyle = '#7df9ff';
    g.fillText(c.code, pad, H - 44);
  }
  return canvas.toDataURL('image/jpeg', 0.9);
}
