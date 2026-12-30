// Twintig bij twintig, zodat icoontjes en letters dezelfde pixelmaat hebben.
const paths = {
  play: 'M4 2h3v2h3v2h3v2h3v1h2v2h-2v1h-3v2h-3v2H7v2H4z',
  pause: 'M4 3h4v14H4zM12 3h4v14h-4z',
  right: 'M5 2h4v2h2v2h2v2h2v4h-2v2h-2v2H9v2H5v-2h2v-2h2v-2h2V8H9V6H7V4H5z',
  back: 'M7 3h3v2H8v2H6v2h13v3H6v2h2v2h2v2H7v-2H5v-2H3v-2H1V9h2V7h2V5h2z',
  close: 'M3 3h3v2h2v2h4V5h2V3h3v3h-2v2h-2v4h2v2h2v3h-3v-2h-2v-2H8v2H6v2H3v-3h2v-2h2V8H5V6H3z',
  full: 'M2 2h6v3H5v3H2zM12 2h6v6h-3V5h-3zM2 12h3v3h3v3H2zM15 12h3v6h-6v-3h3z',
  small: 'M5 2h3v6H2V5h3zM12 2h3v3h3v3h-6zM2 12h6v6H5v-3H2zM12 12h6v3h-3v3h-3z',
  sound: 'M1 7h4V5h2V3h3v14H7v-2H5v-2H1zM12 6h2v2h1v4h-1v2h-2zM15 3h2v2h1v2h1v6h-1v2h-1v2h-2v-2h1v-2h1V7h-1V5h-1z',
  mute: 'M1 7h4V5h2V3h3v14H7v-2H5v-2H1zM12 7h2v2h3V7h2v2h-2v2h2v2h-2v-2h-3v2h-2v-2h2V9h-2z',
  gear: 'M8 1h4v3h2V3h3v3h-1v2h3v4h-3v2h1v3h-3v-1h-2v3H8v-3H6v1H3v-3h1v-2H1V8h3V6H3V3h3v1h2zM8 7v1H7v4h1v1h4v-1h1V8h-1V7z',
  help: 'M5 2h10v2h2v5h-2v2h-3v2H8V9h3V7h2V5H7v3H3V4h2zM8 15h4v4H8z',
  lock: 'M6 2h8v2h2v4h2v10H2V8h2V4h2zM7 5v3h6V5zM9 11v4h2v-4z',
  leftKey: 'M8 3h3v2H9v2H7v1h11v4H7v1h2v2h2v2H8v-2H6v-2H4v-2H2V9h2V7h2V5h2z',
  jump: 'M8 3h4v2h2v2h2v2h2v3h-3v-2h-3v8H8v-8H5v2H2V9h2V7h2V5h2z',
  dash: 'M2 4h3v2h2v2h2v4H7v2H5v2H2v-3h2v-2h2V9H4V7H2zM10 4h3v2h2v2h2v4h-2v2h-2v2h-3v-3h2v-2h2V9h-2V7h-2z',
  reset: 'M7 2h7v2h2v2h2v8h-2v2h-2v2H6v-2H4v-2H2v-3h3v2h2v2h6v-2h2V7h-2V5H8v2h2v2H2V1h2v3h3z',
  check: 'M1 9h3v2h2v2h2v-2h2V9h2V7h2V5h2V3h3v4h-2v2h-2v2h-2v2h-2v2H9v2H6v-2H4v-2H2v-2H1z',
  home: 'M8 2h4v2h2v2h2v2h2v2h1v2h-3v6h-5v-5H9v5H4v-6H1v-2h1V8h2V6h2V4h2z',
  share: 'M8 1h4v2h2v2h2v3h-3V6h-2v7H9V6H7v2H4V5h2V3h2zM2 10h3v6h10v-6h3v9H2z',
};

const star = 'M9 1h2v2h1v2h1v2h6v3h-2v2h-2v3h1v4h-3v-2h-2v-1H9v1H7v2H4v-4h1v-3H3v-2H1V7h6V5h1V3h1z';
const art = {
  diamond:['M1 4h3v2h2v2h1V6h1V4h1V2h2v2h1v2h1v2h1V6h2V4h3v6h-1v6H2v-6H1z','#33caff','M3 13h14v2H3zM9 5h2v4H9z','#c8ffff','M9 10h2v2H9z','#8047ef','M15 1h2v2h2v2h-2v2h-2V5h-2V3h2z','#fff'],
  crown:['M1 4h3v2h2v2h1V6h1V4h1V2h2v2h1v2h1v2h1V6h2V4h3v6h-1v6H2v-6H1z','#ffc63c','M3 13h14v2H3zM9 5h2v4H9z','#fff595','M9 10h2v2H9z','#ff3d61'],
  bolt: ['M10 1h8v2h-2v2h-2v2h-2v1h6v2h-2v2h-2v2h-2v2h-2v2H8v1H5v-2h1v-3h2v-2H2v-2h2V8h2V6h2V3h2z','#35ffd7','M11 2h3v2h-2v2h-2v2H8V6h2V4h1z','#e2ffff'],
  star: [star, '#ffcb28', 'M9 4h2v5H4v1H3V8h5V6h1z', '#fff6ad'],
  empty: [star, '#554882', 'M3 8h5V6h1V4h2v5H3z', '#766599'],
  gem: ['M7 2h6v1h3v2h2v3h1v5h-2v2h-2v2h-2v1H7v-1H5v-2H3v-2H1V8h1V5h2V3h3z','#169de9','M6 4h7v1h3v5h-3v3H4V7h2z','#52f5ff','M7 5h4v2H8v2H5V7h2z','#fff'],
  heart: ['M3 3h5v2h4V3h5v2h2v6h-2v2h-2v2h-2v2h-2v2H9v-2H7v-2H5v-2H3v-2H1V5h2z','#ff365c','M3 5h4v1H5v2H3z','#fff2ef'],
  letter: ['M1 3h18v14H1z','#24163a','M2 4h16v12H2z','#f39b45','M2 4h16v2h-2v2h-3v2h-2v2H9v-2H7V8H4V6H2z','#fff4ba','M2 7h2v2h3v2h2v2h2v-2h2V9h3V7h2v9H2z','#ffd976','M13 11h4v4h-4z','#e85962','M3 13h5v1H3z','#be5c44'],
  quote: ['M1 3h8v9H7v2H5v2H2v-3h2v-3H1zM11 3h8v9h-2v2h-2v2h-3v-3h2v-3h-3z','#ffc72b','M2 4h5v2H4v2H2zM12 4h5v2h-3v2h-2z','#fffdc6'],
  map: ['M1 5h3V4h3V3h1v13H5v1H2v1H1zM13 5h3V4h3v12h-2v1h-4z','#62e4cd','M8 3h2v1h3v13h-2v-1H8z','#32aeb4','M2 6h3V5h2v3H5v3H2zM15 10h3v4h-2v1h-2v-3h1z','#fff08d','M11 1h5v1h1v4h-1v2h-1v1h-1v2h-1V9h-1V8h-1V6h-1V2h1z','#ff586c','M12 3h3v2h-3z','#fff4d8'],
  book: ['M1 5h3V3h5v2h2V3h5v2h3v13h-7v1H8v-1H1z','#ffad35','M2 4h5v1h2v11H7v-1H2zM11 5h2V4h5v11h-5v1h-2z','#fff2bf','M3 7h4v1H3zM3 10h4v1H3zM13 7h4v1h-4zM13 10h4v1h-4z','#bc7448','M13 3h3v7h-1V9h-1v1h-1z','#ff4268'],
  time: ['M7 1h6v2h-2v1h3v2h3v3h1v6h-2v2h-2v2H6v-2H4v-2H2V9h1V6h3V4h3V3H7z','#ffbf24','M6 7h8v2h1v5h-2v2H7v-2H5V9h1z','#643574','M9 8h2v4h3v1H9z','#fffde8','M6 5h6v1H6zM4 7h2v2H4z','#fff7a4'],
};

export function icon(name) {
  const shape = art[name];
  let content = '';
  if (shape) {
    for(let i=0;i<shape.length;i+=2) content += '<path d="'+shape[i]+'" fill="'+shape[i+1]+'"/>';
  } else content = '<path fill="currentColor" fill-rule="evenodd" d="'+paths[name]+'"/>';
  return '<svg class="icon i-'+name+'" viewBox="0 0 20 20" aria-hidden="true" focusable="false">'+content+'</svg>';
}
export function supplyIcons(root = document) {
  for(const el of root.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);
}
