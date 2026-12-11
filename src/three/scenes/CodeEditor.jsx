import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox, Text } from '@react-three/drei'
import * as THREE from 'three'
import mono from '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff?url'
import { CODE, SYNTAX, TERMINAL, colorRanges, lineColors } from '../codeTheme'
import { getUI, setUI, state } from '../../store'

// window metrics (world units)
export const EDITOR = { w: 5.6, h: 4.3 }
const FS = 0.15 // code font size
const LH = 1.55 // line height (em)
const LINE = FS * LH
const ADV = FS * 0.6 // Geist Mono advance is exactly 0.6em
const BAR = 0.42 // title bar height
const LINES = CODE.split('\n')

/** Typing schedule: when each character appears, with human-ish rhythm. */
function schedule(src, cps = 72) {
  const times = new Float32Array(src.length)
  let t = 0
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    t += (1 / cps) * (0.55 + rnd() * 0.9)
    if (c === '\n') t += 0.14
    if (c === ',' || c === '(') t += 0.03
    times[i] = t
  }
  return times
}

/** Rounded neon border with a soft outer glow, drawn as one additive quad. */
function FrameGlow({ w, h, intensity = 1 }) {
  const pad = 1.3
  const uniforms = useMemo(
    () => ({
      uSize: { value: new THREE.Vector2(w + pad * 2, h + pad * 2) },
      uBox: { value: new THREE.Vector2(w / 2, h / 2) },
      uR: { value: 0.14 },
      uTime: { value: 0 },
      uI: { value: intensity },
    }),
    [w, h, intensity],
  )
  useFrame((_, dt) => (uniforms.uTime.value += dt))
  return (
    <mesh position={[0, 0, -0.07]}>
      <planeGeometry args={[w + pad * 2, h + pad * 2]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        vertexShader={/* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
        fragmentShader={/* glsl */ `
          uniform vec2 uSize; uniform vec2 uBox; uniform float uR; uniform float uTime; uniform float uI;
          varying vec2 vUv;
          float sdRound(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
          void main(){
            vec2 p = (vUv - 0.5) * uSize;
            float d = sdRound(p, uBox, uR);
            float ang = atan(p.y, p.x);
            vec3 c = mix(vec3(0.30, 0.88, 1.0), vec3(0.49, 0.36, 1.0), 0.5 + 0.5 * sin(ang + uTime * 0.7));
            c = mix(c, vec3(1.0, 0.30, 0.62), smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(ang * 2.0 - uTime * 0.45)));
            float line = exp(-abs(d) * 70.0) * 1.7;
            float glow = exp(-max(d, 0.0) * 4.2) * step(0.0, d) * 0.32;
            gl_FragColor = vec4(c * (line + glow) * uI, 1.0);
          }`}
      />
    </mesh>
  )
}

function Lights({ x, y }) {
  return ['#ff5f57', '#febc2e', '#28c840'].map((c, i) => (
    <mesh key={c} position={[x + i * 0.19, y, 0.07]}>
      <circleGeometry args={[0.055, 24]} />
      <meshBasicMaterial color={c} toneMapped={false} />
    </mesh>
  ))
}

function Label({ children, color = SYNTAX.comment, size = 0.095, ...props }) {
  return (
    <Text font={mono} fontSize={size} color={color} anchorY="middle" {...props}>
      {children}
    </Text>
  )
}

/** The main editor window: tabs, gutter, typing code, caret, minimap and status bar. */
export function Editor({ onDone, onRestart }) {
  const { w, h } = EDITOR
  const code = useRef()
  const caret = useRef()
  const active = useRef()
  const num = useRef()
  const status = useRef()
  const mini = useRef([])
  const typed = useRef(-1)
  const startAt = useRef(null)
  const done = useRef(false)
  const times = useMemo(() => schedule(CODE), [])
  const ranges = useMemo(() => colorRanges(CODE), [])
  const minimap = useMemo(() => lineColors(CODE), [])
  // a re-render resets drei's text props; force the next frame to repaint gutter/status
  typed.current = -1

  const top = h / 2
  const x0 = -w / 2 + 0.66 // code column
  const y0 = top - BAR - 0.16 // first line box top

  const restart = (now) => {
    startAt.current = now + 0.2
    typed.current = -1
    done.current = false
  }

  useFrame((s) => {
    const time = s.clock.elapsedTime
    if (startAt.current == null && getUI().entered) restart(time + 0.6)
    let n = 0
    if (state.reducedMotion) n = CODE.length
    else if (startAt.current != null) {
      const el = time - startAt.current
      while (n < CODE.length && times[n] <= el) n++
    }
    const want = CODE.slice(0, n) || ' '
    if (code.current && code.current.text !== want) {
      code.current.text = want
      code.current.sync()
    }
    if (n !== typed.current) {
      typed.current = n
      const before = CODE.slice(0, n)
      const row = (before.match(/\n/g) || []).length
      const col = n - (before.lastIndexOf('\n') + 1)
      if (caret.current) caret.current.position.set(x0 + col * ADV + 0.012, y0 - (row + 0.5) * LINE, 0.075)
      if (active.current) active.current.position.y = y0 - (row + 0.5) * LINE
      if (num.current) {
        num.current.text = String(row + 1)
        num.current.position.y = y0 - (row + 0.5) * LINE
        num.current.sync()
      }
      if (status.current) {
        status.current.text = `main*   TypeScript   UTF-8   Ln ${row + 1}, Col ${col + 1}`
        status.current.sync()
      }
      mini.current.forEach((m, i) => m && (m.visible = i <= row))
      if (n >= CODE.length && !done.current) {
        done.current = true
        onDone?.(time)
      }
    }
    if (caret.current) {
      const typing = n > 0 && n < CODE.length
      caret.current.visible = typing || Math.floor(time * 1.8) % 2 === 0
    }
  })

  return (
    <group
      onPointerOver={(e) => {
        e.stopPropagation()
        setUI({ cursor: 'Re-run' })
      }}
      onPointerOut={() => setUI({ cursor: null })}
      onClick={(e) => {
        e.stopPropagation()
        // re-run: the next frame restarts the typing from scratch
        startAt.current = null
        onRestart?.()
      }}
    >
      <FrameGlow w={w} h={h} />
      <RoundedBox args={[w, h, 0.1]} radius={0.14} smoothness={4}>
        <meshBasicMaterial color="#090e1c" transparent opacity={0.9} />
      </RoundedBox>
      {/* title bar */}
      <Lights x={-w / 2 + 0.24} y={top - BAR / 2} />
      <mesh position={[-w / 2 + 0.95 + 1.05, top - BAR / 2 - 0.02, 0.058]}>
        <planeGeometry args={[2.1, BAR - 0.04]} />
        <meshBasicMaterial color="#111a31" />
      </mesh>
      <mesh position={[-w / 2 + 0.95 + 1.05, top - 0.045, 0.06]}>
        <planeGeometry args={[2.1, 0.014]} />
        <meshBasicMaterial color="#4de1ff" toneMapped={false} />
      </mesh>
      <mesh position={[-w / 2 + 1.15, top - BAR / 2 - 0.02, 0.062]}>
        <planeGeometry args={[0.22, 0.15]} />
        <meshBasicMaterial color="#3178c6" />
      </mesh>
      <Label color="#ffffff" size={0.075} anchorX="center" position={[-w / 2 + 1.15, top - BAR / 2 - 0.02, 0.07]}>
        TS
      </Label>
      <Label color="#e8eeff" anchorX="left" position={[-w / 2 + 1.34, top - BAR / 2 - 0.02, 0.07]}>
        himanshu.config.ts
      </Label>
      <Label anchorX="left" position={[-w / 2 + 3.2, top - BAR / 2 - 0.02, 0.07]}>
        film.tsx
      </Label>
      <Label anchorX="right" position={[w / 2 - 0.2, top - BAR / 2 - 0.02, 0.07]}>
        ~/portfolio
      </Label>
      <mesh position={[0, top - BAR, 0.06]}>
        <planeGeometry args={[w, 0.008]} />
        <meshBasicMaterial color="#1c2746" />
      </mesh>
      {/* active line + gutter */}
      <mesh ref={active} position={[0.15, y0 - LINE / 2, 0.056]}>
        <planeGeometry args={[w - 0.3, LINE]} />
        <meshBasicMaterial color="#141d36" transparent opacity={0.85} />
      </mesh>
      <Text
        font={mono}
        fontSize={FS * 0.82}
        lineHeight={(LH * FS) / (FS * 0.82)}
        color="#3a4668"
        anchorX="right"
        anchorY="top"
        textAlign="right"
        position={[x0 - 0.2, y0, 0.065]}
      >
        {LINES.map((_, i) => i + 1).join('\n')}
      </Text>
      <Text ref={num} font={mono} fontSize={FS * 0.82} color="#c6d2f2" anchorX="right" anchorY="middle" position={[x0 - 0.2, y0 - LINE / 2, 0.07]}>
        1
      </Text>
      {/* the code */}
      <Text
        ref={code}
        font={mono}
        fontSize={FS}
        lineHeight={LH}
        anchorX="left"
        anchorY="top"
        colorRanges={ranges}
        color={SYNTAX.ident}
        position={[x0, y0, 0.07]}
      >
        {' '}
      </Text>
      <mesh ref={caret} position={[x0, y0 - LINE / 2, 0.075]}>
        <planeGeometry args={[0.018, FS * 1.25]} />
        <meshBasicMaterial color="#4de1ff" toneMapped={false} />
      </mesh>
      {/* minimap */}
      {minimap.map((c, i) =>
        c ? (
          <mesh
            key={i}
            ref={(m) => (mini.current[i] = m)}
            visible={false}
            position={[w / 2 - 0.52 + Math.min(LINES[i].length, 46) * 0.0042, y0 - 0.05 - i * 0.075, 0.065]}
          >
            <planeGeometry args={[Math.min(LINES[i].length, 46) * 0.0084, 0.032]} />
            <meshBasicMaterial color={c} transparent opacity={0.75} />
          </mesh>
        ) : null,
      )}
      <mesh position={[w / 2 - 0.33, y0 - 0.5, 0.06]}>
        <planeGeometry args={[0.44, 1.0]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.035} />
      </mesh>
      {/* status bar */}
      <mesh position={[0, -h / 2 + 0.27, 0.06]}>
        <planeGeometry args={[w, 0.008]} />
        <meshBasicMaterial color="#1c2746" />
      </mesh>
      <mesh position={[-w / 2 + 0.27, -h / 2 + 0.135, 0.065]}>
        <circleGeometry args={[0.035, 16]} />
        <meshBasicMaterial color="#28c840" toneMapped={false} />
      </mesh>
      <Text ref={status} font={mono} fontSize={0.085} color="#6f7ea6" anchorX="left" anchorY="middle" position={[-w / 2 + 0.38, -h / 2 + 0.135, 0.07]}>
        main*   TypeScript   UTF-8   Ln 1, Col 1
      </Text>
      <Label size={0.085} color="#4de1ff" anchorX="right" position={[w / 2 - 0.22, -h / 2 + 0.135, 0.07]}>
        Prettier
      </Label>
    </group>
  )
}

/** Small terminal that runs the "film" once the file is written. */
export function Terminal({ startAt }) {
  const w = 3.3
  const h = 1.24
  const text = useRef()
  const { str, ranges, times } = useMemo(() => {
    let s = ''
    const r = {}
    for (const line of TERMINAL) {
      for (const [seg, color] of line) {
        r[s.length] = new THREE.Color(color).getHex()
        s += seg
      }
      s += '\n'
    }
    s = s.trimEnd()
    // command types out, output lines land in two beats
    const t = new Float32Array(s.length)
    const firstBreak = s.indexOf('\n')
    const secondBreak = s.indexOf('\n', firstBreak + 1)
    for (let i = 0; i < s.length; i++) {
      t[i] = i < firstBreak ? 0.25 + i * 0.055 : i < secondBreak ? 1.4 : 2.1
    }
    return { str: s, ranges: r, times: t }
  }, [])
  useFrame((s) => {
    if (!text.current) return
    let n = 0
    if (state.reducedMotion) n = str.length
    else if (startAt.current != null) {
      const el = s.clock.elapsedTime - startAt.current
      while (n < str.length && times[n] <= el) n++
    }
    const want = str.slice(0, n) || ' '
    if (text.current.text !== want) {
      text.current.text = want
      text.current.sync()
    }
  })
  return (
    <group>
      <FrameGlow w={w} h={h} intensity={0.7} />
      <RoundedBox args={[w, h, 0.08]} radius={0.1} smoothness={4}>
        <meshBasicMaterial color="#070b16" transparent opacity={0.94} />
      </RoundedBox>
      <Lights x={-w / 2 + 0.2} y={h / 2 - 0.17} />
      <Label anchorX="center" position={[0, h / 2 - 0.17, 0.07]} size={0.08}>
        zsh - portfolio
      </Label>
      <mesh position={[0, h / 2 - 0.33, 0.05]}>
        <planeGeometry args={[w, 0.008]} />
        <meshBasicMaterial color="#1c2746" />
      </mesh>
      <Text ref={text} font={mono} fontSize={0.105} lineHeight={1.6} anchorX="left" anchorY="top" colorRanges={ranges} position={[-w / 2 + 0.2, h / 2 - 0.42, 0.07]}>
        {' '}
      </Text>
    </group>
  )
}
