# Lokale spelbestanden

- `lilita.woff2` is `files/lilita-one-latin-400-normal.woff2` uit `@fontsource/lilita-one@6.0.0` (SIL OFL).
- `three-180.js` bevat de gebruikte onderdelen van Three.js r180 (MIT). De browser laadt ze rechtstreeks vanaf GitHub Pages.

Om de bundel opnieuw te maken, voer je in een lege tijdelijke map het volgende uit en kopieer je het resultaat naar deze map.

```sh
npm install --no-save three@0.180.0 esbuild@0.28.2
cat > three.js <<'JS'
export { Scene, PerspectiveCamera, WebGLRenderer, Fog, Group, Mesh, MeshLambertMaterial, MeshBasicMaterial, Color, CanvasTexture, SRGBColorSpace, DirectionalLight, HemisphereLight, BoxGeometry, SphereGeometry, CylinderGeometry, IcosahedronGeometry, CircleGeometry, PlaneGeometry, BufferAttribute, DoubleSide, Shape, ExtrudeGeometry, TorusGeometry } from 'three';
export {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
JS
./node_modules/.bin/esbuild three.js --bundle --minify --format=esm --outfile=three-180.js
perl -pi -e 's/[ \t]+$//' three-180.js
```
