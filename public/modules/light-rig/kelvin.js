const byte = value => Math.min(255, Math.max(0, Math.round(value)));

export class Kelvin {
  static toSRGB(kelvin) {
    // Approximate black-body color in the 1000–40000 K range.
    const t = Math.max(1000, Math.min(40000, kelvin)) / 100;
    return {
      r: t <= 66 ? 255 : byte(329.6987 * (t - 60) ** -0.1332),
      g: t <= 66 ? byte(99.4708 * Math.log(t) - 161.1196) : byte(288.1222 * (t - 60) ** -0.07551),
      b: t >= 66 ? 255 : t <= 19 ? 0 : byte(138.5177 * Math.log(t - 10) - 305.0448),
    };
  }

  static toHex(kelvin) {
    return '#' + Object.values(this.toSRGB(kelvin)).map(c => c.toString(16).padStart(2, '0')).join('');
  }
}
