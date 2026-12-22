const HEX = /^#[0-9a-fA-F]{6}$/;

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getChatTheme(value) {
  const colors = typeof value === 'string' ? value.split(',').map((s) => s.trim()) : [];
  const valid = colors.length >= 1 && colors.length <= 2 && colors.every((part) => HEX.test(part));
  const stops = valid ? colors : ['#c65a20'];
  const avgLum = stops.reduce((sum, hex) => sum + luminance(hex), 0) / stops.length;

  return {
    accent: stops[0],
    background: stops.length === 2 ? `linear-gradient(135deg, ${stops[0]}, ${stops[1]})` : stops[0],
    text: avgLum > 0.45 ? '#231b15' : '#ffffff',
  };
}
