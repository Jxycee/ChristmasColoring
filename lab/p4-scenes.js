export function canvas(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c.getContext('2d', { willReadFrequently: true });
}
export function scene(kind) {
  const c = canvas(360, 480),
    seeds = [];
  let seed = 528;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function oval(x, y, a, b, color, rotation = 0, probe = true) {
    c.beginPath();
    c.ellipse(x, y, a, b, rotation, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
    if (probe) seeds.push([x, y]);
  }
  function box(x, y, w, h, color, probe = true) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
    if (probe) seeds.push([x + w / 2, y + h / 2]);
  }
  const dark = '#233148',
    gold = '#f8b653',
    cream = '#fdf0c8',
    red = '#a4364c';
  box(0, 0, 360, 480, '#83bbc9', false);
  if (kind === 0) {
    oval(180, 230, 149, 193, dark, 0, false);
    oval(180, 245, 120, 150, '#e4a37e', 0, false);
    oval(180, 340, 29, 12, red);
    for (const x of [129, 231]) {
      oval(x, 214, 32, 21, cream, 0, false);
      oval(x, 214, 13, 16, dark);
      oval(x, 275, 21, 12, '#c5635b');
    }
    oval(152, 96, 84, 35, dark, -0.38, false);
  } else if (kind === 1) {
    for (const x of [88, 272]) oval(x, 132, 56, 60, dark);
    oval(180, 255, 147, 151, '#bb6533', 0, false);
    for (let i = 0; i < 2800; i++) {
      const x = rnd() * 294 - 147,
        y = rnd() * 300 - 150;
      if (x * x + y * y < 20000)
        oval(x + 180, y + 255, 1, 8, rnd() < 0.5 ? '#864522' : '#d58b52', -x * 0.005, false);
    }
    for (const x of [121, 239]) oval(x, 213, 16, 21, dark);
    oval(180, 301, 70, 54, cream, 0, false);
    oval(180, 283, 26, 19, dark);
  } else if (kind === 2) {
    box(173, 240, 14, 240, '#335a43', false);
    oval(105, 390, 69, 24, '#335a43', 0.56, false);
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5;
      oval(180 + 94 * Math.sin(a), 192 - 94 * Math.cos(a), 41, 62, red, a);
    }
    oval(180, 192, 46, 46, gold, 0, false);
  } else {
    box(43, 180, 274, 246, cream, false);
    c.beginPath();
    c.moveTo(12, 180);
    c.lineTo(180, 48);
    c.lineTo(348, 180);
    c.fillStyle = red;
    c.fill();
    for (const x of [70, 236]) for (const y of [213, 319]) box(x, y, 54, 63, dark);
    box(149, 307, 62, 119, red);
    oval(180, 135, 24, 24, gold, 0, false);
  }
  const im = c.getImageData(0, 0, 360, 480);
  for (let i = 0; i < im.data.length; i += 4) {
    const x = (i / 4) % 360,
      y = Math.floor(i / 1440);
    const d = (rnd() - 0.5) * 45 + 12 * Math.sin(x * 0.11 + y * 0.07) + 20 * (x / 360 - 0.5);
    for (let k = 0; k < 3; k++) im.data[i + k] += d;
  }
  c.putImageData(im, 0, 0);
  return { c, seeds };
}
