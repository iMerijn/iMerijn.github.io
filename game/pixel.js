export const ink = '#130f32';

export function block(c, color, x, y, w = 1, h = 1) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

// Gerasterde lijn voor kabels, ledematen en andere kleine details.
export function line(c, color, x1, y1, x2, y2, width = 1) {
  const count = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))));
  const offset = Math.floor(width / 2);
  for (let i=0; i<=count; i++) {
    block(c, color, x1 + (x2-x1)*i/count - offset, y1 + (y2-y1)*i/count - offset, width, width);
  }
}

// Rechthoek met getrapte hoeken.
export function box(c, color, x, y, w, h, cut = 2) {
  block(c, color, x + cut, y, w - 2*cut, h);
  for (let i=0; i<cut; i++) {
    block(c, color, x+i, y+cut-i, 1, h-2*(cut-i));
    block(c, color, x+w-i-1, y+cut-i, 1, h-2*(cut-i));
  }
}

export function pixels(c, pattern, palette, x = 0, y = 0) {
  for (let row=0; row<pattern.length; row++) {
    const s = pattern[row];
    for (let i=0; i<s.length;) {
      const key = s[i];
      let end = i + 1;
      while (s[end] === key) end++;
      if (palette[key]) block(c, palette[key], x+i, y+row, end-i);
      i = end;
    }
  }
}

export function sparkle(c, x, y, color, radius = 3) {
  block(c, color, x-radius, y, 2*radius+1, 1);
  block(c, color, x, y-radius, 1, 2*radius+1);
  if (radius > 2) block(c, color, x-1, y-1, 3, 3);
  block(c, '#fff', x, y);
}

export function surface(w, h, paint) {
  const result = document.createElement('canvas');
  result.width = w;
  result.height = h;
  const c = result.getContext('2d');
  c.imageSmoothingEnabled = false;
  paint(c);
  return result;
}
