import * as THREE from 'three';

function surface(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function stroke(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// The height of the key light stays visually quiet. The brighter practical strips
// sit in the upper wall and along the kick plate, clear of the portrait.
function wallFinish(ctx, width, height) {
  const wash = ctx.createLinearGradient(0, 0, 0, height);
  for (const [t, color] of [[0,'#121d29'], [.34,'#24394a'], [.58,'#1a2736'], [.85,'#141e2a'], [1,'#0f1922']]) {
    wash.addColorStop(t, color);
  }
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(i * 384, 0);
    // Recessed, chamfered wall cassettes with a small steel lip.
    const seam = [[0,0],[0,125],[27,152],[27,350],[0,377],[0,512]];
    stroke(ctx, seam, '#101b24', 8);
    ctx.translate(4, 0);
    stroke(ctx, seam, '#3a4952', 2);
    ctx.translate(-4, 0);
    stroke(ctx, [[27,158],[71,158],[99,186],[384,186]], '#0c1823', 9);
    stroke(ctx, [[36,336],[59,313],[329,313],[355,287],[384,287]], '#101b27', 3);
    const strip = [[76,158],[104,186],[i % 2 ? 290 : 364,186]];
    ctx.shadowColor = '#47d4e0';
    ctx.shadowBlur = 22;
    stroke(ctx, strip, '#4eabb5', 5);
    stroke(ctx, [[27,203],[27,282]], '#387888', 5);
    ctx.shadowBlur = 0;
    stroke(ctx, strip, '#a2e4e8', 2.5);
    stroke(ctx, [[27,203],[27,282]], '#76bec8', 2);
    for (let vent = 0; vent < 9; vent++) {
      const x = 63 + vent * 7;
      stroke(ctx, [[x,326],[x-5,334]], '#0e1a23', 3);
    }
    // Keep a clear portrait backdrop between the illuminated side panels.
    if (i !== 2) {
      stroke(ctx, [[0,475],[384,475]], '#09151f', 13);
      stroke(ctx, [[15,473],[365,473]], i % 2 ? '#487d89' : '#60a1a7', 2.5);
    }
    ctx.restore();
  }
}

function chamber() {
  const finish = surface(1536, 512, wallFinish);
  finish.wrapS = THREE.RepeatWrapping;
  finish.repeat.x = 5;
  const material = new THREE.MeshStandardMaterial({
    color: 0x777c86, emissive: 0xffffff, emissiveMap: finish, roughness: .83,
  });
  // An elliptical cyclorama keeps the backdrop lamp's original mark at z = -5.
  const profile = [[-.02, .92],[.08, .946],[.22, .968],[.47, .986],[.78, .997],[1, 1],[6.4, 1]];
  const v = [], uv = [], indices = [];
  const segments = 120;
  for (let j = 0; j < profile.length; j++) {
    const [y, r] = profile[j];
    for (let i = 0; i <= segments; i++) {
      const u = i / segments, a = (u - .5) * Math.PI * 2;
      v.push(12 * r * Math.sin(a), y, 6 - 11 * r * Math.cos(a));
      uv.push(u + .032, Math.max(0, y / 6.4));
      if (!j || !i) continue;
      const d = j * (segments + 1) + i, b = d - (segments + 1);
      indices.push(b-1, b, d, b-1, d, d-1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const wall = new THREE.Mesh(geometry, material);
  wall.receiveShadow = true;
  return wall;
}

function deckFinish(ctx, width, height) {
  ctx.fillStyle = '#19212a';
  ctx.fillRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);
  const scale = width / 32;
  ctx.scale(scale, scale);
  // Azimuth divisions register a lamp's angle relative to the subject.
  for (let i = -16; i <= 16; i += 2) {
    stroke(ctx, [[i,-16],[i,16]], '#131c24', .022);
    stroke(ctx, [[-16,i],[16,i]], '#131c24', .022);
  }
  function arc(radius, start, end, color, weight) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, start, end);
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  for (const r of [.65, 1.5, 1.56, 2.68, 2.8, 4.3]) {
    arc(r, 0, Math.PI * 2, '#34434c', .018);
  }
  for (let i = 0; i < 72; i++) {
    const a = i * Math.PI / 36;
    const major = i % 6 === 0;
    ctx.save();
    ctx.rotate(a);
    stroke(ctx, [[2.68,0],[major ? 2.81 : 2.735,0]], major ? '#68828b' : '#475963', major ? .028 : .018);
    ctx.restore();
    if (major) arc(1.55, a + .07, a + .29, '#599da3', .028);
  }
}

export function buildSet(scene, subject) {
  const floor = new THREE.MeshStandardMaterial({
    color: 0x5b626d, roughness: .85, emissive: 0xffffff,
    emissiveMap: surface(2048, 2048, deckFinish),
  });
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(32, 32), floor);
  deck.rotation.x = -Math.PI / 2;
  deck.receiveShadow = true;
  scene.add(chamber(), deck);

  const carbon = new THREE.MeshStandardMaterial({ color: 0x343c47, emissive: 0x17222b, roughness: .54, metalness: .32 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x75818a, emissive: 0x29353e, roughness: .36, metalness: .6 });
  const inlay = new THREE.MeshBasicMaterial({ color: 0x6fadb3 });
  function collar(top, bottom, base, height, material) {
    const part = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 64), material);
    part.position.y = base + height / 2;
    part.castShadow = part.receiveShadow = true;
    subject.add(part);
  }
  collar(.55, .61, 0, .065, carbon);
  collar(.51, .54, .065, .02, metal);
  collar(.245, .28, .085, .735, carbon);
  collar(.248, .248, .82, .012, inlay);
  collar(.267, .25, .832, .068, metal);
  return floor;
}
