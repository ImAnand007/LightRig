import { MathUtils } from 'three';
import { lightColor, lightKeys } from './rig.js';

export function angleDelta(from, to, turn) {
  return MathUtils.euclideanModulo(to - from + turn / 2, turn) - turn / 2;
}

// Resolve gels and disabled lamps once when the edit or preset arrives.
export function appearance(rig) {
  const lights = {};
  for (const id of lightKeys) {
    const p = rig.lights[id];
    lights[id] = { ...p, color: lightColor(p), intensity: p.enabled ? p.intensity : 0 };
  }
  return { lights, scene: { ...rig.scene } };
}

export function blendAppearance(from, to, t) {
  const lights = {}, scene = {};
  for (const id of lightKeys) {
    const a = from.lights[id], b = to.lights[id];
    const p = { enabled: true, color: a.color.clone().lerp(b.color, t) };
    for (const key of ['distance', 'elevation', 'intensity', 'coneAngle', 'penumbra', 'decay']) {
      p[key] = MathUtils.lerp(a[key], b[key], t);
    }
    p.azimuth = a.azimuth + angleDelta(a.azimuth, b.azimuth, 360) * t;
    lights[id] = p;
  }
  for (const key of ['floor', 'ambient', 'exposure']) {
    scene[key] = MathUtils.lerp(from.scene[key], to.scene[key], t);
  }
  scene.rotation = from.scene.rotation + angleDelta(from.scene.rotation, to.scene.rotation, 360) * t;
  return { lights, scene };
}
