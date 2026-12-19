// Local linear regression against luminance. A sliding box keeps work independent of radius.
function guided(lum, rg, by, w, h, r, sigma) {
  const n = w * h,
    scratch = new Float32Array(n);
  function mean(src) {
    const dst = new Float32Array(n);
    function pass(input, out, lines, len, step, pitch) {
      for (let l = 0; l < lines; l++) {
        const base = l * pitch;
        let sum = 0;
        for (let i = -r; i < len; i++) {
          if (i + r < len) sum += input[base + (i + r) * step];
          if (i > r) sum -= input[base + (i - r - 1) * step];
          if (i >= 0) out[base + i * step] = sum / (1 + Math.min(i, r) + Math.min(len - 1 - i, r));
        }
      }
    }
    pass(src, scratch, h, w, 1, w);
    pass(scratch, dst, w, h, w, 1);
    return dst;
  }
  const ml = mean(lum),
    product = new Float32Array(n);
  const cross = (ch) => {
    for (let i = 0; i < n; i++) product[i] = ch[i] * lum[i];
    return mean(product);
  };
  const variance = cross(lum);
  for (let i = 0; i < n; i++) variance[i] = Math.max(0, variance[i] - ml[i] * ml[i]);
  return [lum, rg, by].map((ch) => {
    const mu = ch === lum ? ml : mean(ch);
    const a = ch === lum ? variance.slice() : cross(ch),
      b = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const cov = ch === lum ? a[i] : a[i] - mu[i] * ml[i];
      a[i] = cov / (variance[i] + sigma * sigma * 2);
      b[i] = mu[i] - a[i] * ml[i];
    }
    const slope = mean(a),
      offset = mean(b);
    for (let i = 0; i < n; i++) offset[i] += slope[i] * lum[i];
    return offset;
  });
}
