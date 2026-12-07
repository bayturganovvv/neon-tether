/**
 * @fileoverview Canvas PNG scorecard generator and Web Share API helper.
 */

/**
 * Render a neon score card PNG blob for sharing.
 * @param {object} info
 * @param {number} info.score
 * @param {number} info.distance
 * @param {number} info.best
 * @param {number} info.combo
 * @param {boolean} info.isDaily
 * @param {string} [info.dateKey]
 * @returns {Promise<Blob | null>}
 */
export function buildScoreCardBlob(info) {
  const cv = document.createElement('canvas');
  cv.width = 800;
  cv.height = 450;
  const ctx = cv.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  const bg = ctx.createLinearGradient(0, 0, 800, 450);
  bg.addColorStop(0, '#060714');
  bg.addColorStop(0.55, '#111033');
  bg.addColorStop(1, '#26082E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 800, 450);

  // Subtle synth grid
  ctx.strokeStyle = 'rgba(25, 242, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 800; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 280);
    ctx.lineTo(x, 450);
    ctx.stroke();
  }
  for (let y = 280; y <= 450; y += 34) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(800, y);
    ctx.stroke();
  }

  // Border frame
  ctx.strokeStyle = '#19F2FF';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 764, 414);

  // Brand title
  ctx.fillStyle = '#19F2FF';
  ctx.font = '900 32px Orbitron, system-ui, sans-serif';
  ctx.fillText('NEON TETHER', 48, 76);

  if (info.isDaily) {
    ctx.fillStyle = '#FFC53B';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(`DAILY CHALLENGE · ${info.dateKey || ''}`, 48, 108);
  }

  // Score hero
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 112px Orbitron, system-ui, sans-serif';
  ctx.fillText(String(info.score), 48, 232);

  ctx.fillStyle = '#8E92B8';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`DISTANCE ${info.distance}m   ·   MAX COMBO x${Math.max(1, info.combo)}   ·   BEST ${info.best}`, 48, 284);

  // Stylized tether vector icon on right
  ctx.save();
  ctx.strokeStyle = '#FF2E93';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(655, 95);
  ctx.lineTo(595, 225);
  ctx.stroke();
  ctx.fillStyle = '#8CFF3B';
  ctx.beginPath();
  ctx.arc(655, 95, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#19F2FF';
  ctx.beginPath();
  ctx.arc(595, 225, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#19F2FF';
  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('PLAY AT BAYTURGANOVVV.GITHUB.IO/GAMES', 48, 396);

  return new Promise((resolve) => cv.toBlob(resolve, 'image/png'));
}

/**
 * Share score image via Web Share API, falling back to PNG download / clipboard copy.
 * @param {Parameters<typeof buildScoreCardBlob>[0]} info
 * @param {string} shareText
 * @returns {Promise<'shared'|'downloaded'|'copied'>}
 */
export async function shareScoreCard(info, shareText) {
  const blob = await buildScoreCardBlob(info);

  if (blob && typeof navigator !== 'undefined' && navigator.share) {
    try {
      const file = new File([blob], 'neon-tether-score.png', { type: 'image/png' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'Neon Tether', text: shareText, files: [file] });
        return 'shared';
      }
    } catch {
      /* fallback below */
    }
    try {
      await navigator.share({ title: 'Neon Tether', text: shareText });
      return 'shared';
    } catch {
      /* fallback below */
    }
  }

  if (blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'neon-tether-score.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 400);
    return 'downloaded';
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(shareText);
  }
  return 'copied';
}
