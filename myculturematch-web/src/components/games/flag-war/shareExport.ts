import type { ShareCardData } from '@/src/services/flagWar';

/** Export PNG canvas (§15) : 1080×1350 (story) ou 1200×630 (lien), fonds solides. */
export function downloadSharePng(data: ShareCardData, format: 'story' | 'link'): void {
  const w = format === 'story' ? 1080 : 1200;
  const h = format === 'story' ? 1350 : 630;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#0B1220'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#111C2E'; ctx.strokeStyle = '#E8A33D'; ctx.lineWidth = 6;
  const pad = format === 'story' ? 70 : 48;
  ctx.beginPath(); ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 28); ctx.fill(); ctx.stroke();
  const x = pad + 56; let y = pad + 96;
  ctx.fillStyle = '#F2C14E'; ctx.font = `900 ${format === 'story' ? 44 : 38}px Arial, sans-serif`;
  ctx.fillText('Flag Wars · PROTOTYPE', x, y); y += format === 'story' ? 150 : 100;
  ctx.fillStyle = '#EEF3FA'; ctx.font = `900 ${format === 'story' ? 92 : 72}px Arial, sans-serif`;
  ctx.fillText(data.countryName.toUpperCase(), x, y); y += format === 'story' ? 96 : 76;
  ctx.fillStyle = '#F2C14E'; ctx.font = `800 ${format === 'story' ? 56 : 44}px Arial, sans-serif`;
  ctx.fillText(`RANG MONDIAL : #${data.rank}`, x, y); y += format === 'story' ? 96 : 72;
  ctx.fillStyle = '#7DD3FC'; ctx.font = `800 ${format === 'story' ? 52 : 42}px Arial, sans-serif`;
  ctx.fillText(`Score ${data.cupName} : ${data.weeklyScore} drapeaux`, x, y); y += format === 'story' ? 88 : 64;
  ctx.fillStyle = '#7FD6AE'; ctx.font = `800 ${format === 'story' ? 46 : 38}px Arial, sans-serif`;
  ctx.fillText(`Ton apport session : +${data.sessionContribution}`, x, y); y += format === 'story' ? 80 : 60;
  ctx.fillStyle = '#F5A35C'; ctx.font = `800 ${format === 'story' ? 44 : 36}px Arial, sans-serif`;
  ctx.fillText(data.aboveName ? `Objectif : à ${data.gap} drapeaux du n°${data.rank - 1} (${data.aboveName})` : 'Statut : n°1 Mondial', x, y);
  ctx.fillStyle = '#9AA9BE'; ctx.font = `600 ${format === 'story' ? 34 : 28}px Arial, sans-serif`;
  ctx.fillText('Flag Wars · Prototype · simulation locale', x, h - pad - 64);
  const link = document.createElement('a');
  link.download = `flagwar-${data.iso.toLowerCase()}-${w}x${h}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function shareText(data: ShareCardData): string {
  const goal = data.aboveName ? `Plus que ${data.gap} drapeaux pour dépasser ${data.aboveName}.` : 'Je tiens la première place mondiale.';
  return `Je défends ${data.countryName} (n°${data.rank} mondial, ${data.weeklyScore} drapeaux) sur Flag Wars (prototype, simulation locale), ${data.cupName}. ${goal} Rejoins la bataille !`;
}
