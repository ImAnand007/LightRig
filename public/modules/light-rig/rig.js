import * as THREE from 'three';
import { Kelvin } from './kelvin.js';

export const lightNames = { key: 'Key Light', fill: 'Fill Light', rim: 'Rim Light', backdrop: 'Backdrop' };
export const lightKeys = Object.keys(lightNames);
export const modes = { rgb: 'RGB', 'false-color': 'False color', luminance: 'Luminance' };
export const colors = { key: '#ffb057', fill: '#78baff', rim: '#bd9bff', backdrop: '#72debc' };
export const presets = {
  studio: 'Three Point', rembrandt: 'Rembrandt', split: 'Split', butterfly: 'Butterfly',
  neon: 'Neon', silhouette: 'Silhouette',
};

function light(intensity, kelvin, distance, azimuth, elevation, coneAngle = 55, gel = '#ffffff') {
  return { enabled: intensity > 0, intensity, kelvin, distance, azimuth, elevation, coneAngle,
    penumbra: 0.48, decay: 2, gel };
}

export function createRig(preset = 'studio') {
  const lights = {
    key: light(80, 4500, 2.4, -60, 21, 60),
    fill: light(35, 8500, 2.2, 66, 11, 70, '#bad9ff'),
    rim: light(65, 6800, 2.1, 145, 30, 46, '#d2cbff'),
    backdrop: light(30, 6000, 2.5, 0, 0, 85),
  };
  const scene = { floor: 15, ambient: 8, exposure: 0, rotation: 0 };
  switch (preset) {
    case 'rembrandt':
      lights.key = light(90, 3400, 2.4, -50, 34, 48);
      lights.fill = light(4, 4600, 2.6, 72, 8);
      lights.rim = light(34, 2600, 2.2, 134, 30);
      lights.backdrop = light(19, 3000, 2.5, 0, 0, 74);
      scene.ambient = 3;
      break;
    case 'split':
      lights.key = light(100, 7200, 2.1, 90, 10);
      lights.fill.enabled = lights.rim.enabled = false;
      lights.backdrop = light(22, 9800, 2.5, 0, 0);
      scene.ambient = 2;
      break;
    case 'butterfly':
      lights.key = light(95, 5200, 2.4, 0, 42, 70);
      lights.fill = light(22, 5600, 2.2, -34, -12);
      lights.rim = light(62, 4500, 2.2, -130, 18);
      lights.backdrop = light(96, 4600, 2.2, 0, 0, 100);
      scene.ambient = 22;
      break;
    case 'neon':
      lights.key = light(100, 6000, 2.3, -64, 15, 65, '#ff268d');
      lights.fill = light(90, 6500, 2.2, 62, 25, 67, '#36aaff');
      lights.rim = light(98, 6500, 2.3, 154, 33, 58, '#a855ff');
      lights.backdrop = light(55, 6200, 2.4, 0, 0, 85, '#b751ff');
      scene.ambient = 3;
      break;
    case 'silhouette':
      lights.key.enabled = lights.fill.enabled = false;
      lights.rim = light(95, 2700, 2, -154, 27, 68, '#ff7d25');
      lights.backdrop = light(100, 2700, 1.8, 0, 0, 85, '#ff7525');
      scene.ambient = 0;
      break;
  }
  return { preset, basePreset: preset, lights, scene };
}

export function lightColor(p) {
  return new THREE.Color(Kelvin.toHex(p.kelvin)).multiply(new THREE.Color(p.gel));
}

export function strength(p) {
  return p.enabled ? p.intensity / 100 / p.distance ** p.decay : 0;
}

export function keyFill({ key, fill }) {
  const k = strength(key), f = strength(fill);
  if (!k && !f) return '—';
  if (!f) return '1:0';
  if (!k) return '0:1';
  const format = n => Number(n.toFixed(1));
  return k >= f ? `${format(k/f)}:1` : `1:${format(f/k)}`;
}

export function placement(id, p) {
  const a = THREE.MathUtils.degToRad(p.azimuth);
  const e = THREE.MathUtils.degToRad(p.elevation);
  const target = new THREE.Vector3(0, 1.54, id === 'backdrop' ? -5 : 0);
  const position = new THREE.Vector3().setFromSphericalCoords(p.distance, Math.PI/2 - e, a).add(target);
  return { target, position };
}

// [min, max, step] for every number the interface can change.
export const limits = {
  intensity: [0, 100, 1], kelvin: [1800, 12000, 100], distance: [.8, 5, .05], azimuth: [-180, 180, 1],
  elevation: [-20, 80, 1], coneAngle: [10, 120, 1], penumbra: [0, 1, .01], decay: [0, 3, .1],
};
export const sceneLimits = {
  floor: [0, 100, 1], ambient: [0, 100, 1], exposure: [-3, 3, .1], rotation: [-180, 180, 1],
};

const clean = (value, [min, max, step], fallback) => {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  const bounded = Math.min(max, Math.max(min, n));
  return Number((min + Math.round((bounded - min) / step) * step).toFixed(2));
};

// Accept a saved or imported rig, replacing anything missing or out of range.
export function normalizeRig(raw) {
  if (!raw || typeof raw !== 'object' || !raw.lights ||
      !lightKeys.some(id => raw.lights[id] && typeof raw.lights[id] === 'object' && !Array.isArray(raw.lights[id]))) {
    throw new Error('This file does not contain a LightRig setup.');
  }
  const rig = createRig(Object.hasOwn(presets, raw.preset) ? raw.preset
    : Object.hasOwn(presets, raw.basePreset) ? raw.basePreset : 'studio');
  rig.preset = Object.hasOwn(presets, raw.preset) ? raw.preset : 'custom';
  for (const id of lightKeys) {
    const from = raw.lights[id] ?? {}, to = rig.lights[id];
    for (const [key, range] of Object.entries(limits)) to[key] = clean(from[key], range, to[key]);
    if (typeof from.enabled === 'boolean') to.enabled = from.enabled;
    if (typeof from.gel === 'string' && /^#[0-9a-f]{6}$/i.test(from.gel)) to.gel = from.gel.toLowerCase();
  }
  for (const [key, range] of Object.entries(sceneLimits)) {
    rig.scene[key] = clean(raw.scene?.[key], range, rig.scene[key]);
  }
  return rig;
}
