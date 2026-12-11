import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { easing } from 'maath'
import { journey } from '../../data'
import { state } from '../../store'
import { commitHash, journeyFocus } from '../../timeline'
import { JOURNEY_NODES } from '../layout'
import sans from '@fontsource/geist-sans/files/geist-sans-latin-800-normal.woff?url'
import mono from '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff?url'

/*
 * Journey: a git commit graph. `main` runs straight through every milestone; between two
 * milestones a short-lived branch leaves, picks up a couple of commits and merges back in.
 * HEAD travels along main as you scroll and lights the history it has passed.
 * Only the commit in focus shows its full labels, so the frame never fills with text.
 * Uniforms are written through material refs (R3F can hand a material a copy inside Suspense).
 */
const n = JOURNEY_NODES.length
const focusNow = () => THREE.MathUtils.clamp(journeyFocus(state.t), -1, n)

const LINE_VERT = /* glsl */ `
  varying vec2 vUv; varying float vDepth;
  void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`
const LINE_FRAG = /* glsl */ `
  uniform float uTime; uniform float uHead; uniform vec3 uA; uniform vec3 uB; uniform float uBase;
  varying vec2 vUv; varying float vDepth;
  void main(){
    float travelled = step(vUv.x, uHead);
    float flow = 0.5 + 0.5 * sin(vUv.x * 260.0 - uTime * 4.0);
    vec3 col = mix(uA, uB, vUv.x);
    float glow = mix(uBase + flow * 0.1, 0.75 + flow * 0.3, travelled);
    float near = smoothstep(2.5, 7.0, vDepth); // never a fat tube right in front of the lens
    gl_FragColor = vec4(col * glow * near, (0.45 + travelled * 0.55) * near);
  }`

/** A glowing graph lane: a thin tube along a curve, lit up to `head` (0..1 of its length). */
function Lane({ curve, radius = 0.03, a, b, base = 0.16, head }) {
  const geo = useMemo(() => new THREE.TubeGeometry(curve, 320, radius, 6, false), [curve, radius])
  const mat = useRef()
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uHead: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uBase: { value: base } }),
    [a, b, base],
  )
  useFrame((s) => {
    const u = mat.current?.uniforms
    if (!u) return
    u.uTime.value = s.clock.elapsedTime
    u.uHead.value = head()
  })
  return (
    <mesh geometry={geo}>
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={LINE_VERT}
        fragmentShader={LINE_FRAG}
      />
    </mesh>
  )
}

/** One milestone commit: a crisp ring facing the camera, labels only while in focus. */
function Commit({ index, item, position }) {
  const root = useRef()
  const ring = useRef()
  const ripple = useRef()
  const core = useRef()
  const year = useRef()
  const meta = useRef([])
  const color = useMemo(() => new THREE.Color(item.color), [item.color])
  const hot = useMemo(() => color.clone().multiplyScalar(1.7), [color])
  const cold = useMemo(() => color.clone().multiplyScalar(0.45), [color])
  const hash = useMemo(() => commitHash(item), [item])

  useFrame((s, dt) => {
    const focus = 1 - Math.min(1, Math.abs(journeyFocus(state.t) - index))
    const on = focus > 0.5
    const t = s.clock.elapsedTime
    if (root.current) {
      root.current.position.y = position[1] + Math.sin(t * 1.1 + index) * 0.05
      easing.damp3(root.current.scale, 0.85 + focus * 0.3, 0.25, dt)
    }
    if (ring.current) easing.dampC(ring.current.material.color, on ? hot : cold, 0.25, dt)
    if (core.current) easing.dampC(core.current.material.color, on ? hot : cold, 0.25, dt)
    if (ripple.current) {
      const k = (t * 0.6 + index * 0.3) % 1
      ripple.current.scale.setScalar(1 + k * 0.65)
      ripple.current.material.opacity = (1 - k) * 0.5 * focus
    }
    const detail = THREE.MathUtils.smoothstep(focus, 0.45, 0.9)
    if (year.current) {
      year.current.fillOpacity = THREE.MathUtils.damp(year.current.fillOpacity ?? 1, 0.35 + detail * 0.65, 8, dt)
      easing.damp3(year.current.scale, 0.62 + detail * 0.38, 0.2, dt)
    }
    meta.current.forEach((m) => m && (m.fillOpacity = THREE.MathUtils.damp(m.fillOpacity ?? 1, detail, 8, dt)))
  })

  const keep = (i) => (m) => (meta.current[i] = m)
  return (
    <group ref={root} position={position}>
      <Billboard>
        <mesh ref={ring}>
          <torusGeometry args={[0.36, 0.026, 12, 72]} />
          <meshBasicMaterial color={cold} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -0.02]}>
          <circleGeometry args={[0.34, 48]} />
          <meshBasicMaterial color="#05070f" />
        </mesh>
        <mesh ref={core} position={[0, 0, 0.01]}>
          <circleGeometry args={[0.1, 32]} />
          <meshBasicMaterial color={cold} toneMapped={false} />
        </mesh>
        <mesh ref={ripple}>
          <ringGeometry args={[0.42, 0.44, 72]} />
          <meshBasicMaterial color={hot} toneMapped={false} transparent opacity={0} depthWrite={false} />
        </mesh>
        <group position={[0, 1.12, 0]}>
          <Text ref={keep(0)} font={mono} fontSize={0.1} color="#e5c07b" anchorX="center" anchorY="middle" position={[0, 0.42, 0]} letterSpacing={0.04}>
            {`commit ${hash}`}
          </Text>
          <Text ref={year} font={sans} fontSize={0.52} color={item.color} anchorX="center" anchorY="middle" letterSpacing={-0.03}>
            {item.year}
          </Text>
          <Text ref={keep(1)} font={mono} fontSize={0.095} color="#cfd6ff" anchorX="center" anchorY="top" position={[0, -0.34, 0]} letterSpacing={0.08}>
            {item.org.split(' (')[0].toUpperCase().slice(0, 34)}
          </Text>
        </group>
      </Billboard>
    </group>
  )
}

/** A small commit dot on a branch. */
function Dot({ position, color }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.06, 16, 16]} />
      <meshBasicMaterial color={new THREE.Color(color).multiplyScalar(1.3)} toneMapped={false} />
    </mesh>
  )
}

const haloFrag = /* glsl */ `
  varying vec2 vUv;
  void main(){ float d = clamp(length(vUv - 0.5) * 2.0, 0.0, 1.0); float g = 1.0 - d; g = g * g * g; gl_FragColor = vec4(vec3(0.35, 0.8, 1.0) * g * 0.9, g); }`

/** HEAD: a small bright marker that rides main, with a git-style ref tag. */
function Head({ curve, frac }) {
  const ref = useRef()
  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    if (!ref.current) return
    curve.getPointAt(THREE.MathUtils.clamp(frac(), 0, 1), tmp)
    ref.current.position.copy(tmp)
  })
  return (
    <group ref={ref}>
      <mesh>
        <sphereGeometry args={[0.065, 20, 20]} />
        <meshBasicMaterial color={[1.4, 2.0, 2.4]} toneMapped={false} />
      </mesh>
      <Billboard>
        <mesh position={[0, 0, -0.01]}>
          <planeGeometry args={[1.2, 1.2]} />
          <shaderMaterial
            vertexShader={`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
            fragmentShader={haloFrag}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <group position={[1.02, -0.6, 0]}>
          {/* the ref tag is drawn over everything, so it never hides behind a commit ring */}
          <mesh position={[0, 0, -0.01]} renderOrder={20}>
            <planeGeometry args={[1.08, 0.24]} />
            <meshBasicMaterial color="#9ee57a" transparent opacity={0.28} depthWrite={false} depthTest={false} />
          </mesh>
          <mesh renderOrder={21}>
            <planeGeometry args={[1.06, 0.22]} />
            <meshBasicMaterial color="#07120c" transparent opacity={0.9} depthWrite={false} depthTest={false} />
          </mesh>
          <Text font={mono} fontSize={0.1} color="#9ee57a" anchorX="center" anchorY="middle" position={[0, 0, 0.01]} renderOrder={22} material-depthTest={false}>
            HEAD -&gt; main
          </Text>
        </group>
      </Billboard>
    </group>
  )
}

export default function Journey() {
  const graph = useMemo(() => {
    const nodes = JOURNEY_NODES.map((p) => new THREE.Vector3(...p))
    const start = nodes[0].clone().add(new THREE.Vector3(0, -0.2, 14))
    const end = nodes[n - 1].clone().add(new THREE.Vector3(0, -0.2, -16))
    const main = new THREE.CatmullRomCurve3([start, ...nodes, end], false, 'centripetal')

    // where each node sits along main, as a fraction of its length
    const lengths = main.getLengths(600)
    const total = lengths[600]
    const at = (u) => lengths[Math.round(u * 600)] / total
    const stops = [0, ...nodes.map((_, k) => at((k + 1) / (n + 1))), 1]

    // a short branch between each pair of milestones, alternating sides
    const branches = nodes.slice(0, -1).map((p, k) => {
      const q = nodes[k + 1]
      const s = k % 2 === 0 ? 1 : -1
      const curve = new THREE.CatmullRomCurve3(
        [
          p,
          p.clone().add(new THREE.Vector3(s * 0.7, 0.2, -2.6)),
          new THREE.Vector3().lerpVectors(p, q, 0.5).add(new THREE.Vector3(s * 1.7, 0.35, 0)),
          q.clone().add(new THREE.Vector3(s * 0.7, 0.2, 2.6)),
          q,
        ],
        false,
        'centripetal',
      )
      return { curve, color: journey[k + 1].color, dots: [0.33, 0.66].map((u) => curve.getPointAt(u).toArray()) }
    })
    return { main, stops, branches }
  }, [])

  // HEAD position along main: interpolate between the milestone stops by the current focus
  const headFrac = useRef(0)
  const mainHead = useMemo(() => () => headFrac.current, [])
  useFrame((_, dt) => {
    const f = focusNow() + 1 // 0 = start of main, k + 1 = milestone k, n + 1 = end
    const i = Math.min(Math.floor(f), graph.stops.length - 2)
    const target = THREE.MathUtils.lerp(graph.stops[i], graph.stops[i + 1], f - i)
    headFrac.current = THREE.MathUtils.damp(headFrac.current, target, 5, dt)
  })

  return (
    <group>
      <Lane curve={graph.main} radius={0.032} a="#4de1ff" b="#7c5cff" head={mainHead} />
      {graph.branches.map((b, k) => (
        <group key={k}>
          <Lane curve={b.curve} radius={0.02} a={b.color} b={b.color} base={0.22} head={() => THREE.MathUtils.clamp(focusNow() - k, 0, 1)} />
          {b.dots.map((p, i) => (
            <Dot key={i} position={p} color={b.color} />
          ))}
        </group>
      ))}
      <Head curve={graph.main} frac={mainHead} />
      {journey.map((item, k) => (
        <Commit key={k} index={k} item={item} position={JOURNEY_NODES[k]} />
      ))}
    </group>
  )
}
