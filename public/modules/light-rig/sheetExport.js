import { colors, keyFill, lightKeys, lightNames, placement, presets } from './rig.js';

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = text => String(text).replace(/[&<>"']/g, c => escapes[c]);

export const presetName = rig => presets[rig.preset] ?? 'Custom setup';

// Overhead plan. North is the backdrop, the camera is at the bottom; one square is one metre.
export function plotSVG(rig) {
  const fixtures = lightKeys.map(id => ({ id, p: rig.lights[id], ...placement(id, rig.lights[id]) }));
  const north = Math.floor(Math.min(-5, ...fixtures.map(({ position }) => position.z))) - 2;
  const south = Math.ceil(Math.max(3, ...fixtures.map(({ position }) => position.z))) + 2;
  const scale = Math.min(47, 570 / (south - north));
  const x = n => 300 + n * scale, y = n => 40 + (n - north) * scale;
  const subjectY = y(0);
  let grid = '';
  for (let i = -6; i <= 6; i++) grid += `<path d="M${x(i)} 40V${y(south)}"/>`;
  for (let i = north; i <= south; i++) grid += `<path d="M${x(-6)} ${y(i)}H${x(6)}"/>`;
  const lamps = fixtures.map(({ id, p, position: a, target: b }) => {
    const angle = Math.atan2(b.z - a.z, b.x - a.x);
    const reach = Math.hypot(b.x - a.x, b.z - a.z), half = Math.min(60, p.coneAngle / 2) * Math.PI / 180;
    const edge = side => {
      const length = Math.min(reach / Math.cos(half), reach * 1.4);
      return `${x(a.x + Math.cos(angle + side * half) * length).toFixed(1)} ${y(a.z + Math.sin(angle + side * half) * length).toFixed(1)}`;
    };
    const deg = (angle * 180 / Math.PI).toFixed(1), below = a.z > b.z ? 30 : -22;
    return `<g opacity="${p.enabled ? 1 : .3}"><path d="M${x(a.x).toFixed(1)} ${y(a.z).toFixed(1)}L${edge(-1)}L${edge(1)}Z" fill="${colors[id]}" opacity=".13"/>
<rect x="-7" y="-17" width="14" height="34" rx="3" fill="${colors[id]}" transform="translate(${x(a.x).toFixed(1)} ${y(a.z).toFixed(1)}) rotate(${deg})"/>
<text x="${x(a.x).toFixed(1)}" y="${(y(a.z) + below).toFixed(1)}" text-anchor="middle" fill="#e9ebef" font-size="12" font-weight="600">${lightNames[id]}</text></g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 680" role="img" aria-label="Overhead lighting plan" font-family="Inter,Arial,sans-serif"><rect width="600" height="680" fill="#101215"/><g stroke="#23272d">${grid}</g>
<path d="M${x(-4.8)} ${y(-5)}H${x(4.8)}" stroke="#a7adb7" stroke-width="5"/><text x="300" y="${y(-5) - 12}" text-anchor="middle" fill="#a7adb7" font-size="12">Backdrop</text>
${lamps}<circle cx="300" cy="${subjectY}" r="14" fill="#e9ebef"/><path d="M294 ${subjectY + 11}h12l-6 10z" fill="#e9ebef" transform="rotate(${-rig.scene.rotation} 300 ${subjectY})"/>
<path d="M286 644h28v18h-28zM293 644l3-7h8l3 7z" fill="#a7adb7"/><text x="326" y="658" fill="#a7adb7" font-size="12">Camera side</text><text x="16" y="664" fill="#7d848f" font-size="11">1 square = 1 m</text></svg>`;
}

export const rigJSON = rig => JSON.stringify({ app: 'LightRig', version: 1, ...rig }, null, 2);

export function sheetHTML(rig, frame, title = presetName(rig)) {
  const rows = lightKeys.map(id => {
    const p = rig.lights[id], { position } = placement(id, p);
    const cells = p.enabled ? [`${p.intensity}%`, `${p.kelvin} K`, `<i style="background:${p.gel}"></i>${p.gel}`,
      `${p.distance.toFixed(2)} m`, `${p.azimuth}°`, `${position.y.toFixed(2)} m`, `${p.coneAngle}°`,
      `${Math.round(p.penumbra * 100)}%`, p.decay.toFixed(1)]
      : ['Off', ...Array(8).fill('–')];
    return `<tr><th><b style="background:${colors[id]}"></b>${lightNames[id]}</th>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
  }).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)} – LightRig shot sheet</title>
<style>*{box-sizing:border-box}body{font:14px/1.5 Inter,Arial,sans-serif;color:#17191d;max-width:1000px;margin:32px auto;padding:0 20px}h1{margin:0;font-size:28px}p{margin:4px 0 20px;color:#555b66}.pics{display:grid;grid-template-columns:1.5fr 1fr;gap:16px;align-items:start}img,svg{width:100%;border-radius:8px;display:block}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;margin-top:24px;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:9px 8px;border-bottom:1px solid #dcdfe4;white-space:nowrap}b,i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:7px;border:1px solid #0003}@media(max-width:640px){.pics{grid-template-columns:1fr}}@media print{body{margin:0}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}}</style>
<h1>${escape(title)}</h1><p>Key to fill ${keyFill(rig.lights)} · Exposure ${rig.scene.exposure > 0 ? '+' : ''}${rig.scene.exposure} stops · Ambient ${rig.scene.ambient}% · Floor gloss ${rig.scene.floor}% · Subject turn ${rig.scene.rotation}°</p>
<div class="pics"><img src="${frame}" alt="Rendered frame">${plotSVG(rig)}</div>
<div class="scroll"><table><thead><tr><th>Light</th><th>Power</th><th>Colour</th><th>Gel</th><th>Distance</th><th>Azimuth</th><th>Height</th><th>Beam</th><th>Softness</th><th>Falloff</th></tr></thead><tbody>${rows}</tbody></table></div></html>`;
}

export function download(name, data, type) {
  const url = data.startsWith('data:') ? data : URL.createObjectURL(new Blob([data], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  if (!data.startsWith('data:')) setTimeout(() => URL.revokeObjectURL(url), 10000);
}
