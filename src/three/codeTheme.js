import * as THREE from 'three'

/** Editor palette (neon take on a dark IDE theme). */
export const SYNTAX = {
  comment: '#5f6f94',
  keyword: '#c792ea',
  string: '#9ee57a',
  type: '#ffcb6b',
  prop: '#82aaff',
  fn: '#4de1ff',
  number: '#ff7ab8',
  punct: '#8b98bb',
  ident: '#e8eeff',
}

/** The file that types itself in the opening shot. Keep lines under ~46 chars. */
export const CODE = `// himanshu.config.ts
import { Engineer } from '@dsce/ise'

export const himanshu = new Engineer({
  name: 'Himanshu B A',
  based: 'Bangalore, IN',
  stack: ['React', 'Node', 'Python', 'Web3'],
  shipped: ['MedicoERP', 'DentalOS', 'MicroLab'],
  interned: ['ISRO', 'Bluestock', 'RLogic'],
  openToWork: true,
})

himanshu.ship() // scroll to roll the film`

export const TERMINAL = [
  [['$ ', SYNTAX.fn], ['npm run film', SYNTAX.ident]],
  [['> compiling 8 scenes ... ', SYNTAX.comment], ['done', SYNTAX.string]],
  [['> ready ', SYNTAX.comment], ['localhost:2026', SYNTAX.prop]],
]

const RULES = [
  [/\/\/[^\n]*/y, 'comment'],
  [/'[^'\n]*'/y, 'string'],
  [/\b(?:import|from|export|const|new|return)\b/y, 'keyword'],
  [/\b(?:true|false|null|\d+)\b/y, 'number'],
  [/\b[A-Z][A-Za-z0-9]*\b/y, 'type'],
  [/\b[a-zA-Z_]\w*(?=\s*:)/y, 'prop'],
  [/\b[a-zA-Z_]\w*(?=\()/y, 'fn'],
  [/[{}()[\],.;:=]/y, 'punct'],
  [/[A-Za-z_@/][\w/@-]*/y, 'ident'],
  [/\s+/y, null],
]

/** Tiny regex tokenizer → troika `colorRanges` ({ charIndex: hexColor }). */
export function colorRanges(src) {
  const out = {}
  let i = 0
  let last = null
  while (i < src.length) {
    let matched = false
    for (const [re, type] of RULES) {
      re.lastIndex = i
      const m = re.exec(src)
      if (m) {
        if (type && type !== last) {
          out[i] = new THREE.Color(SYNTAX[type]).getHex()
          last = type
        }
        i += m[0].length
        matched = true
        break
      }
    }
    if (!matched) i++
  }
  return out
}

/** Colour of the first token on each line, for the editor minimap. */
export function lineColors(src) {
  return src.split('\n').map((line) => {
    const t = line.trim()
    if (!t) return null
    if (t.startsWith('//')) return SYNTAX.comment
    if (/^(import|export|const)/.test(t)) return SYNTAX.keyword
    if (/^\w+:/.test(t)) return SYNTAX.prop
    if (/^\w+\./.test(t)) return SYNTAX.fn
    return SYNTAX.punct
  })
}

/* ---------------- token atlas for floating code / the code tunnel ---------------- */

export const TOKENS = [
  'const', '=>', '{ }', '</>', 'async', 'await', 'import', 'return', 'fn()', '[ ]', '&&', '||', '===', '!=',
  'let', 'npm i', 'git', 'push', 'def', 'class', 'new', 'null', 'true', '0x1F', '1011', '0101', ';', '/* */',
  '//', '#!', '<div>', 'props', 'state', 'map()', 'SQL', 'JOIN', 'API', 'JSON', 'POST', 'GET', '200', '404',
  'yield', 'try', 'catch', 'if', 'else', 'for', 'while', 'self', 'this', 'export', 'React', 'Node', 'py',
  'sol', 'hash', 'tx', 'CNN', 'loss', 'epoch', 'relu', 'ERP', '$_', '++', '::', '...', '?.', '??', '=', '%',
]

export const ATLAS = { cols: 8, rows: 10 }
let atlas = null

/** One shared canvas texture holding every token, white on transparent. */
export function getTokenAtlas() {
  if (atlas) return atlas
  const { cols, rows } = ATLAS
  const cw = 160
  const ch = 64
  const canvas = document.createElement('canvas')
  canvas.width = cols * cw
  canvas.height = rows * ch
  const ctx = canvas.getContext('2d')
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    TOKENS.slice(0, cols * rows).forEach((t, i) => {
      const size = Math.min(38, (cw * 0.86) / (t.length * 0.6))
      ctx.font = `500 ${size}px "Geist Mono", ui-monospace, monospace`
      ctx.fillText(t, (i % cols) * cw + cw / 2, Math.floor(i / cols) * ch + ch / 2)
    })
    tex.needsUpdate = true
  }
  draw()
  document.fonts?.load('500 38px "Geist Mono"').then(draw).catch(() => {})
  atlas = { texture: tex, count: Math.min(TOKENS.length, cols * rows), cellAspect: cw / ch }
  return atlas
}

/** Cell offset of token i in uv-grid units (canvas textures are flipped on upload). */
export function tileOf(i) {
  const { cols, rows } = ATLAS
  return [i % cols, rows - 1 - Math.floor(i / cols)]
}

/** Single code characters for the falling-code sky: 8×8 cells, white on transparent. */
const RAIN = '{}[]()<>=+-*/;:!?&|#$%_~^.,@01234567890123456789abcdefnrstxyzABCDEFXYZ'
let chars = null
export function getCharAtlas() {
  if (chars) return chars
  const grid = 8
  const cell = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = grid * cell
  const ctx = canvas.getContext('2d')
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.generateMipmaps = true
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.anisotropy = 4
  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `600 ${cell * 0.74}px "Geist Mono", ui-monospace, monospace`
    for (let i = 0; i < grid * grid; i++) {
      ctx.fillText(RAIN[i % RAIN.length], (i % grid) * cell + cell / 2, Math.floor(i / grid) * cell + cell / 2 + 2)
    }
    tex.needsUpdate = true
  }
  draw()
  document.fonts?.load(`600 47px "Geist Mono"`).then(draw).catch(() => {})
  chars = { texture: tex, grid }
  return chars
}
