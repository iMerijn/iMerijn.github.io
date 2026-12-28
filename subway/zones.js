import { ball, box, group, tube, texture, bake, decal, badge, ring } from './models.js'

const white = 0xfffee8,
  dark = 0x103631,
  yellow = 0xffc715,
  orange = 0xfe6324
const blue = 0x13bdda,
  lime = 0xa2d525

// Het begin van een vak ligt vijf meter achter het nulpunt.
export function zoneAt(tile) {
  return Math.floor((tile + 3) / 6) % 3
}

export function surface(zone) {
  const water = zone === 1
  const map = texture(1536, 1536, (c, w, h) => {
    c.scale(w / 24, h / 24)
    c.translate(12, 0)
    c.fillStyle = water ? '#2bcaf2' : '#69c94f'
    c.fillRect(-12, 0, 24, 24)
    if (water) {
      // Zon op het water, met een donkere strook langs de vlonder.
      for (let i = 0; i < 530; i++) {
        const x = Math.sin(i * 134.32) * 11.8
        const y = (i * 8.342) % 24
        c.fillStyle = i % 2 ? '#009ecc4d' : '#ccfffd8a'
        c.fillRect(x, y, 0.12 + (i % 13) * 0.064, 0.026 + (i % 4) * 0.017)
      }
    }
    for (let i = 0; i < 32; i++) {
      if (water) {
        c.fillStyle = ['#099eb7', '#14a9bf', '#099eb7', '#069ab5'][i % 4]
        c.fillRect(-4.33, i * 0.75, 8.66, 0.76)
        c.fillStyle = '#007290'
        c.fillRect(-4.33, 0.75 * i, 8.66, 0.019)
      } else {
        c.fillStyle = i % 8 < 4 ? '#ec684b' : '#f27549'
        c.fillRect(-5.65, 0.75 * i, 11.3, 0.755)
      }
    }
    for (const s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      if (water) {
        for (let i = 0; i < 40; i++) {
          c.fillStyle = i % 2 ? '#ffb566' : '#ffc572'
          c.fillRect(4.29, i * 0.6, 1.08, 0.574)
          c.fillStyle = '#8c521f'
          c.fillRect(4.29, i * 0.6 + 0.574, 1.08, 0.026)
        }
        c.fillStyle = '#086c87'
        c.fillRect(5.37, 0, 0.22, 24)
        c.fillStyle = '#00739165'
        c.fillRect(5.59, 0, 1.01, 24)
      } else {
        c.fillStyle = '#913638'
        c.fillRect(4.29, 0, 1.08, 24)
        for (let i = 0; i < 24; i++) {
          c.fillStyle = i % 2 ? '#ffede3' : '#ffb72b'
          c.fillRect(4.39, i + 0.13, i % 4 === 0 ? 0.79 : 0.43, 0.083)
        }
      }
      const edge = c.createLinearGradient(2, 0, 4.35, 0)
      edge.addColorStop(0, '#00233e00')
      edge.addColorStop(1, '#00233e53')
      c.fillStyle = edge
      c.fillRect(2, 0, 2.4, 24)
      c.fillStyle = '#ffffe5'
      for (let i = 0; i < 8; i++) c.fillRect(1.38, i * 3, 0.09, 1.72)
      c.fillRect(4.17, 0, 0.135, 24)
      c.fillRect(5.31, 0, 0.084, 24)
      c.restore()
    }
    for (let i = 0; i < 3100; i++) {
      c.fillStyle = i % 2 ? '#fffde526' : '#27231714'
      c.fillRect(((i * 0.7351) % 8.56) - 4.28, 12 + 12 * Math.sin(i * 27), 0.046, 0.034)
    }
  })
  map.anisotropy = 4
  return map
}

function umbrella(g, x, z, color) {
  tube(g, dark, x, 1.42, z, 0.075, 2.84)
  tube(g, color, x, 2.82, z, 1.82, 0.73, 0.08, 10)
  tube(g, white, x, 2.44, z, 1.82, 0.104, 1.82, 10)
  tube(g, color, x, 2.367, z, 1.821, 0.073, 1.81, 10)
  ball(g, yellow, x, 3.21, z, 0.113, 0.123, 0.113, false, 6)
  box(g, white, x, 0.369, z + 1.85, 1.245, 0.23, 2.673)
  box(g, color, x, 0.509, z + 1.85, 1.146, 0.088, 2.58)
}

function waterslide(g, s, z, color) {
  const a = group(g, 8.48 * s, 0, z)
  a.rotation.y = -s * 0.53
  for (const sign of [-1, 1]) {
    tube(a, dark, sign, 2.35, -1, 0.118, 4.7)
    tube(a, dark, sign, 1.71, 0.88, 0.122, 3.42)
    box(a, yellow, sign, 4.282, -0.05, 0.085, 0.09, 1.96)
  }
  box(a, lime, 0, 3.45, 0, 2.44, 0.321, 2.29)
  tube(a, color, 0, 5.09, 0, 2.025, 1.047, 0.18, 6)
  for (const s of [-1, 0, 1]) {
    const x = 0.81 * s
    box(a, s ? color : 0xfee928, x, 1.99, 2.938, 0.81, 0.142, 5.282).rotation.x = 0.639
    box(a, s ? color : 0xfee928, x, 0.414, 5.613, 0.81, 0.153, 1.272)
  }
  for (const x of [-1.22, -0.405, 0.405, 1.22]) {
    box(a, white, x, 2.123, 2.938, 0.102, 0.322, 5.322).rotation.x = 0.639
    box(a, white, x, 0.551, 5.613, 0.095, 0.326, 1.272)
  }
  for (let i = 0; i < 14; i++) {
    const r = 0.139 + (i % 5) * 0.07
    ball(
      a,
      i % 3 ? 0xb5faff : white,
      1.38 * Math.cos(i * 13.7),
      0.21 + 0.24 * Math.sin(i * 29),
      6.4 + 0.47 * Math.sin(i * 24),
      r,
      1.39 * r,
      r,
      true,
    )
  }
}

export function poolside(g, variant) {
  for (const s of [-1, 1]) {
    const reverse = (s === 1) === !!variant
    box(g, 0x24b8e4, s * 16, -0.137, -12, 32, 0.203, 24.01)
    box(g, 0xffd698, 12.12 * s, -0.026, -12, 4.4, 0.097, 24)
    for (let i = 0; i < 4; i++) {
      const z = -i * 6 - 1
      tube(g, dark, s * 5.594, 0.389, z, 0.093, 0.773)
      tube(g, white, s * 5.594, 0.725, z, 0.106, 0.103)
      box(g, i % 2 ? white : orange, s * 5.594, 0.192, z - 3, 0.202, 0.286, 5.842)
      if (i % 2 === variant) {
        ring(g, orange, s * 6.502, 0.118, z, 0.534, 0.124).rotation.x = Math.PI / 2
        for (const a of [-1, 1]) box(g, white, s * 6.502, 0.182, z + 0.526 * a, 0.22, 0.134, 0.245)
      }
    }
    waterslide(g, s, reverse ? -6 : -18, reverse ? orange : blue)
    const z = reverse ? -18 : -7.5
    box(g, 0xd18c45, 8.751 * s, 0.09, z, 3.919, 0.215, 7.19)
    umbrella(g, 8.751 * s, z - 0.8, reverse ? lime : orange)
    const b = group(g, 7.21 * s, 0.51, z + 4.5)
    ball(b, white, 0, 0, 0, 0.724, 0.724, 0.724, false, 12)
    for (const angle of [0, Math.PI / 2])
      ball(b, angle ? yellow : orange, 0, 0, 0, 0.748, 0.742, 0.368).rotation.y = angle
    b.rotation.z = s * 0.47
  }
}

export function stadium(g, variant) {
  for (const s of [-1, 1]) {
    const stand = group(g, 6.6 * s, 0, -12)
    for (let i = 0; i < 6; i++) {
      const y = 0.44 + i * 0.576
      box(stand, i % 2 ? 0x39464e : 0x243b4c, s * i * 0.818, y / 2, 0, 0.84, y, 24)
      for (let j = 0; j < 20; j++) {
        if (j % 10 === 0) continue
        const seat = [lime, white, orange, blue, yellow][(variant + i + Math.floor(j / 4)) % 5]
        box(stand, seat, s * (i * 0.818 + 0.12), y + 0.055, 11.4 - j * 1.2, 0.47, 0.21, 0.924)
      }
    }
    for (const z of [-8, 8]) {
      tube(stand, dark, 3.43 * s, 3.989, z, 0.183, 7.982)
      const board = group(stand, 3.43 * s, 7.947, z)
      board.rotation.y = -s * 0.82
      board.rotation.x = 0.32
      box(board, dark, 0, 0, 0, 3.39, 1.79, 0.31)
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 4; i++)
          box(board, 0xfffcd3, i * 0.794 - 1.19, j * 0.778 - 0.38, 0.183, 0.696, 0.669, 0.111)
    }
    for (let i = 0; i < 12; i++) box(g, i % 2 ? white : orange, s * 5.66, 0.135, -1 - i * 2, 0.42, 0.301, 2)
    for (let i = 0; i < 5; i++) {
      const z = -2 - i * 5
      const x = s * 8.18
      tube(g, dark, x, 3.261, z, 0.054, 6.52)
      box(
        g,
        [yellow, blue, lime, orange, white][(i + variant) % 5],
        x - s * 0.742,
        5.915,
        z,
        1.513,
        1.105,
        0.069,
      ).rotation.y = -0.53 * s
    }
    box(g, dark, 6.04 * s, 0.712, -12, 0.161, 1.433, 23.978)
    box(g, lime, 6.04 * s, 1.445, -12, 0.186, 0.083, 23.999)
  }
}

export function arch(zone) {
  const g = group(),
    legs = group(g),
    header = group(g),
    frame = group(header)
  const color = [lime, blue, orange][zone]
  const map = texture(1024, 180, (c, w, h) => {
    c.fillStyle = '#11362e'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#fffbea'
    c.textAlign = 'center'
    c.font = '900 134px Outfit,sans-serif'
    c.transform(1, 0, -0.13, 1, 0, 0)
    c.fillText(['SPEELPARK', 'WATERPARK', 'STADION'][zone], w / 2 + 12, h * 0.75, 933)
  })
  for (const s of [-1, 1]) {
    box(legs, dark, 5.24 * s, 3.29, 0, 0.775, 6.58, 0.73, 0.067)
    box(legs, color, 5.24 * s, 2.048, 0.39, 0.744, 4.082, 0.089)
    box(legs, white, 5.24 * s, 4.169, 0.392, 0.76, 0.226, 0.087)
    box(legs, yellow, 5.24 * s, 4.471, 0.391, 0.76, 0.194, 0.089)
    box(frame, color, 4.25 * s, 6.114, 0.108, 2.2, 1.785, 0.568)
    badge(header, 4.25 * s, 6.11, 0.421, 1.792)
    for (let i = 0; i < 4; i++)
      box(legs, white, 5.237 * s, 2.058 + 0.448 * i, 0.45, 0.5, 0.193, 0.031).rotation.z = s * 0.535
  }
  box(frame, dark, 0, 6.083, 0, 11.506, 1.456, 0.66)
  box(frame, color, 0, 6.903, 0, 11.594, 0.278, 0.726)
  box(frame, yellow, 0, 5.292, 0, 11.606, 0.115, 0.714)
  bake(legs)
  bake(frame)
  decal(header, map, 0, 6.078, 0.34, 6.61, 1.328)
  return g
}
