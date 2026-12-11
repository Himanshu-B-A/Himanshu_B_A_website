// Converts a font file into three.js "typeface.json" (the format TextGeometry reads),
// keeping only the glyphs we need. Usage: node scripts/make-typeface.mjs <font.woff> <out.json> [chars]
import fs from 'node:fs'
import opentype from 'opentype.js'

const [, , input, output, chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .-·'] = process.argv
const buf = fs.readFileSync(input)
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
const scale = 1000 / font.unitsPerEm
const r = (n) => Math.round(n * scale)

// split a glyph path into contours of segments, in font units (y up)
function contours(cmds) {
  const out = []
  let cur = null
  let pen = null
  for (const c of cmds) {
    if (c.type === 'M') {
      cur = { start: [c.x, c.y], segs: [] }
      out.push(cur)
      pen = [c.x, c.y]
    } else if (c.type === 'L') {
      cur.segs.push({ t: 'l', a: pen, b: [c.x, c.y] })
      pen = [c.x, c.y]
    } else if (c.type === 'Q') {
      cur.segs.push({ t: 'q', a: pen, c1: [c.x1, c.y1], b: [c.x, c.y] })
      pen = [c.x, c.y]
    } else if (c.type === 'C') {
      cur.segs.push({ t: 'b', a: pen, c1: [c.x1, c.y1], c2: [c.x2, c.y2], b: [c.x, c.y] })
      pen = [c.x, c.y]
    } else if (c.type === 'Z') {
      if (pen && (pen[0] !== cur.start[0] || pen[1] !== cur.start[1])) cur.segs.push({ t: 'l', a: pen, b: cur.start })
    }
  }
  return out.filter((c) => c.segs.length)
}
const area = (c) => {
  let s = 0
  for (const g of c.segs) s += (g.b[0] - g.a[0]) * (g.b[1] + g.a[1])
  return s // > 0 means clockwise with y up
}
const reverse = (c) => {
  const segs = c.segs
    .slice()
    .reverse()
    .map((g) => ({ ...g, a: g.b, b: g.a, c1: g.t === 'b' ? g.c2 : g.c1, c2: g.t === 'b' ? g.c1 : undefined }))
  return { start: segs[0].a, segs }
}

const glyphs = {}
for (const ch of new Set(chars)) {
  const g = font.charToGlyph(ch)
  if (!g) continue
  let cs = contours(g.path.commands)
  // three.js treats clockwise contours as solids: make the biggest contour clockwise
  if (cs.length) {
    const outer = cs.reduce((m, c) => (Math.abs(area(c)) > Math.abs(area(m)) ? c : m))
    if (area(outer) < 0) cs = cs.map(reverse)
  }
  let o = ''
  for (const c of cs) {
    o += `m ${r(c.start[0])} ${r(c.start[1])} `
    for (const s of c.segs) {
      if (s.t === 'l') o += `l ${r(s.b[0])} ${r(s.b[1])} `
      else if (s.t === 'q') o += `q ${r(s.b[0])} ${r(s.b[1])} ${r(s.c1[0])} ${r(s.c1[1])} `
      else o += `b ${r(s.b[0])} ${r(s.b[1])} ${r(s.c1[0])} ${r(s.c1[1])} ${r(s.c2[0])} ${r(s.c2[1])} `
    }
  }
  const bb = g.getBoundingBox()
  glyphs[ch] = { ha: r(g.advanceWidth), x_min: r(bb.x1), x_max: r(bb.x2), o }
}
const bb = { xMin: r(font.tables.head.xMin), yMin: r(font.tables.head.yMin), xMax: r(font.tables.head.xMax), yMax: r(font.tables.head.yMax) }
const json = {
  glyphs,
  familyName: font.names.fontFamily?.en || 'Font',
  ascender: r(font.ascender),
  descender: r(font.descender),
  underlinePosition: r(font.tables.post.underlinePosition),
  underlineThickness: r(font.tables.post.underlineThickness),
  boundingBox: bb,
  resolution: 1000,
  original_font_information: { format: 0, fontFamily: font.names.fontFamily?.en },
}
fs.writeFileSync(output, JSON.stringify(json))
console.log(`wrote ${Object.keys(glyphs).length} glyphs to ${output}`)
