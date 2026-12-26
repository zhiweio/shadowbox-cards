import { CARD_GEOMETRY, SLAB_GEOMETRY } from '../tokens/motionTokens';
import type { CardTextureBundle } from '../textures/deckArtGenerator';
import type { CardFoilFinish, ParallaxCardItem } from '../types';

interface PreviewPose {
  scale: number;
  x: number;
  y: number;
  pitch: number;
  yaw: number;
  flipped: boolean;
  closeup: boolean;
  encased: boolean;
  foil: CardFoilFinish | null;
  typography: boolean;
  lensX: number;
  lensY: number;
  lensRadius: number;
}

const foilHues: Record<CardFoilFinish, number> = {
  'brushed-gold': 38, 'chase-engraved': 14, 'ink-split': 215,
  starlight: 248, prism: 272, cosmos: 301, sparkle: 334,
  qcsr: 172, rainbow: 105, etch: 49, enamel: 196,
};

// The same camera drives the instant cover and the interactive canvas on devices without WebGL.
export function createCardPreview(
  element: HTMLDivElement,
  card: ParallaxCardItem,
  bundle: CardTextureBundle,
) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const width = canvas.width = 840;
  const height = canvas.height = 1176;
  const cover = new Image();
  if (card.coverImageSrc) cover.src = card.coverImageSrc;
  const label = document.createElement('span');
  label.textContent = 'GEM MT 10';
  const frame = document.createElement('div');
  frame.append(label);
  element.replaceChildren(frame, canvas);

  const crop = card.closeupCrop ?? { cx: 0.5, cy: 0.3, span: 0.42 };
  let previous = '';
  let loaded = false;
  bundle.ready.then(() => { loaded = true; });

  return (pose: PreviewPose) => {
    const back = pose.flipped && !pose.closeup;
    const canCompose = loaded && !bundle.missingLayers.size && !!card.foregroundImageSrc;
    const imageReady = cover.complete && cover.naturalWidth > 0;
    if (!imageReady && !canCompose && !loaded && !back) return;

    const w = CARD_GEOMETRY.width * pose.scale;
    const h = CARD_GEOMETRY.height * pose.scale;
    element.style.width = w.toFixed(2) + 'px';
    element.style.height = h.toFixed(2) + 'px';
    const seat = pose.encased ? SLAB_GEOMETRY.cardSeatY * pose.scale : 0;
    element.style.transform = `translate(-50%,-50%) translate(${pose.x}px,${pose.y - seat}px) perspective(${w * 4}px) rotateX(${-pose.pitch}rad) rotateY(${pose.yaw}rad)`;
    frame.hidden = !pose.encased;
    const x = Math.round(width * pose.lensX);
    const y = Math.round(height * (1 - pose.lensY));
    const r = Math.round(width * pose.lensRadius);
    const key = [back, pose.closeup, pose.typography, pose.foil, r, r && x, r && y, loaded, imageReady].join(',');
    if (previous === key) return;
    previous = key;

    ctx.fillStyle = card.palette.bgMid;
    ctx.fillRect(0, 0, width, height);
    if (back) {
      ctx.drawImage(bundle.backTex.image, 0, 0, width, height);
    } else {
      if (imageReady || canCompose) {
        const span = pose.closeup ? crop.span : 1;
        const sx = Math.max(0, Math.min(1 - span, crop.cx - span / 2));
        const sy = Math.max(0, Math.min(1 - span, crop.cy - span / 2));
        const src = imageReady ? cover : bundle.coverCanvas;
        ctx.drawImage(src, sx * src.width, sy * src.height, src.width * span, src.height * span, 0, 0, width, height);
        if (pose.typography && !pose.closeup && loaded) ctx.drawImage(bundle.textTex.image, 0, 0);
      } else {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 38px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('卡图加载失败，请重试', width / 2, height / 2);
      }
      if (pose.foil) {
        const hue = foilHues[pose.foil];
        const sheen = ctx.createLinearGradient(0, 0, width, height);
        sheen.addColorStop(0, `hsla(${hue},90%,66%,.28)`);
        sheen.addColorStop(0.3, 'transparent');
        sheen.addColorStop(0.73, `hsla(${hue},95%,72%,.23)`);
        sheen.addColorStop(1, `hsla(${hue + 64},90%,62%,.1)`);
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, width, height);
      }
    }
    if (r) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.clip();
      const d = r / 2.38;
      ctx.drawImage(canvas, x - d, y - d, d * 2, d * 2, x - r, y - r, r * 2, r * 2);
      ctx.lineWidth = 15;
      ctx.strokeStyle = '#ecf6ff';
      ctx.stroke();
      ctx.restore();
    }
    element.style.visibility = 'visible';
  };
}
