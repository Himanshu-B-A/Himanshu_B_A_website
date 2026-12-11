import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { easing } from 'maath'
import { state } from '../../store'
import sans from '@fontsource/geist-sans/files/geist-sans-latin-600-normal.woff?url'
import mono from '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff?url'

/*
 * Voices: code-review cards drift in a slow orbit around the testimonial, like the review
 * activity on a busy pull request. Decorative only: they make no claims beyond the quotes.
 */
const CENTER = [0, 1.1, -300]
const CARDS = [
  { tag: 'approved', title: 'LGTM — ship it', meta: '+128 -12', color: '#9ee57a' },
  { tag: 'merged', title: 'feat: dashboard v2', meta: 'main', color: '#c792ea' },
  { tag: 'review', title: 'clean refactor', meta: '2 files', color: '#4de1ff' },
  { tag: 'checks', title: 'all tests passing', meta: 'CI ok', color: '#22d3a6' },
  { tag: 'merged', title: 'fix: auth flow', meta: 'main', color: '#c792ea' },
  { tag: 'comment', title: 'great work here', meta: 'reply', color: '#ff7ab8' },
  { tag: 'deployed', title: 'production is green', meta: 'live', color: '#4de1ff' },
  { tag: 'approved', title: 'nice and fast', meta: '+64 -8', color: '#9ee57a' },
]
const W = 2.7
const H = 0.96

const cardVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `
const cardFrag = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity; uniform float uHover; uniform vec2 uSize;
  varying vec2 vUv;
  float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main(){
    vec2 p = (vUv - 0.5) * uSize;
    float d = box(p, uSize * 0.5, 0.12);
    float fill = 1.0 - smoothstep(-0.01, 0.0, d);
    float border = 1.0 - smoothstep(0.0, 0.012, abs(d + 0.006));
    float accent = step(p.x, -uSize.x * 0.5 + 0.05) * fill;
    vec3 bg = mix(vec3(0.035, 0.045, 0.09), vec3(0.06, 0.07, 0.13), vUv.y);
    vec3 col = bg * fill + uColor * accent * 1.4 + mix(vec3(0.35, 0.42, 0.7), uColor, uHover) * border * (0.5 + uHover);
    float a = max(fill * 0.92, border) * uOpacity;
    gl_FragColor = vec4(col, a);
  }`

function Card({ card, index }) {
  const root = useRef()
  const mat = useRef()
  const texts = useRef([])
  const [hover, setHover] = useState(false)
  const uniforms = useMemo(
    () => ({ uColor: { value: new THREE.Color(card.color) }, uOpacity: { value: 0 }, uHover: { value: 0 }, uSize: { value: new THREE.Vector2(W, H) } }),
    [card.color],
  )
  const base = (index / CARDS.length) * Math.PI * 2
  const depth = index % 2 === 0 ? 0 : -3.5

  useFrame((s, dt) => {
    const t = s.clock.elapsedTime
    const a = base + t * 0.035
    const x = Math.cos(a) * (11.4 + (depth ? 1.8 : 0))
    const y = Math.sin(a) * 6.1 + Math.sin(t * 0.8 + index) * 0.15
    const z = depth + Math.sin(a * 2) * 1.2
    if (root.current) {
      root.current.position.set(x, y, z)
      easing.damp3(root.current.scale, hover ? 1.45 : 1.3, 0.15, dt)
    }
    // fade cards while they pass behind the quote window (it covers about |x| < 7.2, |y| < 4 at this depth)
    const k = 19 / (19 - z)
    const gap = Math.max(Math.abs(x * k) - 8.9, Math.abs(y * k) - 4.7)
    const clear = THREE.MathUtils.smoothstep(gap, -1.4, 0.2)
    const on = THREE.MathUtils.smoothstep(state.t, 5.75, 6.1) * (1 - THREE.MathUtils.smoothstep(state.t, 6.85, 7.05))
    const target = on * (depth ? 0.6 : 1) * (0.08 + 0.92 * clear)
    const u = mat.current?.uniforms
    if (u) {
      easing.damp(u.uOpacity, 'value', target, 0.3, dt)
      easing.damp(u.uHover, 'value', hover ? 1 : 0, 0.15, dt)
      texts.current.forEach((m) => m && (m.fillOpacity = u.uOpacity.value))
      if (root.current) root.current.visible = u.uOpacity.value > 0.01
    }
  })

  const keep = (i) => (m) => (texts.current[i] = m)
  return (
    <group ref={root}>
      <Billboard>
        <mesh onPointerOver={() => setHover(true)} onPointerOut={() => setHover(false)}>
          <planeGeometry args={[W, H]} />
          <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={cardVert} fragmentShader={cardFrag} transparent depthWrite={false} />
        </mesh>
        <mesh position={[-W / 2 + 0.42, 0.13, 0.01]}>
          <circleGeometry args={[0.17, 32]} />
          <meshBasicMaterial color={card.color} transparent opacity={0.25} depthWrite={false} />
        </mesh>
        <Text ref={keep(0)} font={mono} fontSize={0.13} color={card.color} anchorX="center" anchorY="middle" position={[-W / 2 + 0.42, 0.13, 0.02]}>
          {card.tag[0].toUpperCase()}
        </Text>
        <Text ref={keep(1)} font={mono} fontSize={0.11} color={card.color} anchorX="left" anchorY="middle" position={[-W / 2 + 0.72, 0.21, 0.02]} letterSpacing={0.1}>
          {card.tag.toUpperCase()}
        </Text>
        <Text ref={keep(2)} font={sans} fontSize={0.2} color="#f4f6ff" anchorX="left" anchorY="middle" position={[-W / 2 + 0.72, -0.04, 0.02]}>
          {card.title}
        </Text>
        <Text ref={keep(3)} font={mono} fontSize={0.105} color="#8ea2c8" anchorX="right" anchorY="middle" position={[W / 2 - 0.18, 0.2, 0.02]}>
          {card.meta}
        </Text>
        <Text ref={keep(4)} font={mono} fontSize={0.095} color="#6f7ea6" anchorX="left" anchorY="middle" position={[-W / 2 + 0.72, -0.27, 0.02]}>
          {`#${String(index * 7 + 11).padStart(3, '0')} · just now`}
        </Text>
      </Billboard>
    </group>
  )
}

export default function Voices() {
  return (
    <group position={CENTER}>
      {CARDS.map((c, i) => (
        <Card key={i} card={c} index={i} />
      ))}
    </group>
  )
}
