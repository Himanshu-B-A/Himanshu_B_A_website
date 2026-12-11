import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import * as THREE from 'three'
import { easing } from 'maath'
import { skillGroups } from '../../data'
import { setUI, state } from '../../store'
import { SKILLS, SKILL_RADIUS } from '../layout'
import mono from '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff?url'
import monoBold from '@fontsource/geist-mono/files/geist-mono-latin-700-normal.woff?url'

/*
 * Skills: a dependency graph. Every skill is a node on a sphere wired to a code core;
 * data pulses run out along the wires. Hovering a group (here or in skills.ts) lights its wires.
 * Labels on the far side of the sphere fade back so the front stays readable.
 * Uniforms are written through material refs (R3F can hand a material a copy inside Suspense).
 */

const CENTER = new THREE.Vector3(...SKILLS)
const hot = { group: null } // group under the pointer in 3D
const activeGroup = () => hot.group || state.skillGroup

function Label({ item }) {
  const ref = useRef()
  const holder = useRef()
  const [hover, setHover] = useState(false)
  const base = useMemo(() => new THREE.Color(item.color), [item.color])
  const white = useMemo(() => new THREE.Color('#ffffff'), [])
  const col = useMemo(() => new THREE.Color(item.color), [item.color])
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const toCam = useMemo(() => new THREE.Vector3(), [])

  useFrame((s, dt) => {
    const m = ref.current
    if (!m || !holder.current) return
    // how much this label faces the camera (1 = front of the sphere, 0 = far side)
    holder.current.getWorldPosition(tmp).sub(CENTER).normalize()
    toCam.copy(s.camera.position).sub(CENTER).normalize()
    const front = THREE.MathUtils.smoothstep(tmp.dot(toCam), -0.55, 0.45)
    const g = activeGroup()
    const active = hover || g === item.group
    const faded = g && g !== item.group && !hover
    easing.dampC(col, active ? white : base, 0.15, dt)
    m.color = col
    const op = active ? 1 : faded ? 0.12 + front * 0.18 : 0.16 + front * 0.84
    m.fillOpacity = THREE.MathUtils.damp(m.fillOpacity ?? 1, op, 8, dt)
    m.outlineOpacity = m.fillOpacity * 0.8
    const sc = (active ? 1.35 : 1) * (0.72 + front * 0.28)
    easing.damp3(m.scale, sc, 0.15, dt)
  })

  return (
    <group ref={holder} position={item.pos}>
      <Billboard>
        <Text
          ref={ref}
          font={mono}
          fontSize={0.19}
          anchorX="center"
          anchorY="bottom"
          position={[0, 0.07, 0]}
          color={item.color}
          outlineWidth={0.006}
          outlineColor="#02030a"
          onPointerOver={(e) => {
            e.stopPropagation()
            setHover(true)
            hot.group = item.group
            setUI({ cursor: item.group })
          }}
          onPointerOut={() => {
            setHover(false)
            if (hot.group === item.group) hot.group = null
            setUI({ cursor: null })
          }}
        >
          {item.name}
        </Text>
      </Billboard>
    </group>
  )
}

const wireVert = /* glsl */ `
  attribute float aT; attribute float aSeed;
  varying float vT; varying float vSeed;
  void main(){ vT = aT; vSeed = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const wireFrag = /* glsl */ `
  uniform float uTime; uniform float uOn; uniform vec3 uColor;
  varying float vT; varying float vSeed;
  void main(){
    float p = fract(vT * 0.9 - uTime * (0.35 + vSeed * 0.25) + vSeed);
    float pulse = smoothstep(0.0, 0.05, p) * (1.0 - smoothstep(0.05, 0.16, p));
    float a = (0.1 + 0.5 * uOn) * (0.35 + 0.65 * vT) + pulse * (0.35 + 1.1 * uOn);
    gl_FragColor = vec4(uColor * (1.0 + pulse * 2.2 * uOn), clamp(a, 0.0, 1.0));
  }`

/** Wires from the core to every skill of one group, with pulses running outwards. */
function Wires({ group, color, points }) {
  const mat = useRef()
  const geo = useMemo(() => {
    const pos = []
    const t = []
    const seed = []
    points.forEach((p, i) => {
      const v = new THREE.Vector3(...p)
      const a = v.clone().setLength(0.95)
      pos.push(a.x, a.y, a.z, v.x, v.y, v.z)
      t.push(0, 1)
      const s = (i * 0.618 + group.length * 0.13) % 1
      seed.push(s, s)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1))
    return g
  }, [points, group])
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uOn: { value: 0.3 }, uColor: { value: new THREE.Color(color) } }), [color])
  useFrame((s, dt) => {
    const u = mat.current?.uniforms
    if (!u) return
    u.uTime.value = s.clock.elapsedTime
    const g = activeGroup()
    easing.damp(u.uOn, 'value', g === group ? 1 : g ? 0.02 : 0.3, 0.18, dt)
  })
  return (
    <lineSegments geometry={geo}>
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        vertexShader={wireVert}
        fragmentShader={wireFrag}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </lineSegments>
  )
}

/** One glowing dot per skill. */
function Nodes({ items }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(items.flatMap((it) => it.pos), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(items.flatMap((it) => new THREE.Color(it.color).toArray()), 3))
    return g
  }, [items])
  return (
    <points geometry={geo}>
      <shaderMaterial
        transparent
        depthWrite={false}
        vertexColors
        blending={THREE.AdditiveBlending}
        vertexShader={/* glsl */ `varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 70.0 / -mv.z; }`}
        fragmentShader={/* glsl */ `varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float core = 1.0 - smoothstep(0.25, 0.4, d); float halo = 1.0 - clamp(d, 0.0, 1.0); gl_FragColor = vec4(vC * (core * 1.6 + halo * halo * 0.5), core + halo * halo * 0.4); }`}
      />
    </points>
  )
}

const glowFrag = /* glsl */ `
  uniform vec3 uColor; varying vec2 vUv;
  void main(){ float d = clamp(length(vUv - 0.5) * 2.0, 0.0, 1.0); float g = 1.0 - d; g = g * g * g; gl_FragColor = vec4(uColor * g, g); }`

/** The code core: two wireframe solids turning against each other around a { } glyph. */
function Core() {
  const a = useRef()
  const b = useRef()
  const glyph = useRef()
  const boxEdges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2, 1.2, 1.2)), [])
  const octEdges = useMemo(() => new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.95)), [])
  const glowU = useMemo(() => ({ uColor: { value: new THREE.Color(0.32, 0.22, 0.75) } }), [])
  const cyan = useMemo(() => new THREE.Color(0.45, 1.25, 1.9), [])
  useFrame((s, dt) => {
    if (a.current) {
      a.current.rotation.x += dt * 0.32
      a.current.rotation.y += dt * 0.45
    }
    if (b.current) {
      b.current.rotation.y -= dt * 0.6
      b.current.rotation.z += dt * 0.22
    }
    if (glyph.current) {
      const g = activeGroup()
      const target = g ? skillGroups.find((x) => x.name === g)?.color : null
      easing.dampC(glyph.current.color, target ? new THREE.Color(target).multiplyScalar(1.8) : cyan, 0.2, dt)
    }
  })
  return (
    <group>
      <lineSegments ref={a} geometry={boxEdges}>
        <lineBasicMaterial color={[0.3, 0.85, 1.5]} toneMapped={false} transparent opacity={0.85} />
      </lineSegments>
      <lineSegments ref={b} geometry={octEdges}>
        <lineBasicMaterial color={[0.75, 0.45, 1.7]} toneMapped={false} transparent opacity={0.9} />
      </lineSegments>
      <Billboard>
        <mesh position={[0, 0, -0.05]}>
          <planeGeometry args={[4.2, 4.2]} />
          <shaderMaterial
            uniforms={glowU}
            vertexShader={`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
            fragmentShader={glowFrag}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <Text ref={glyph} font={monoBold} fontSize={0.5} anchorX="center" anchorY="middle" color={cyan} letterSpacing={-0.05} material-toneMapped={false}>
          {'{ }'}
        </Text>
      </Billboard>
    </group>
  )
}

/** Interactive dependency sphere: drag to spin, hover to inspect. */
export default function Skills() {
  const spin = useRef()
  const drag = useRef({ on: false, x: 0, y: 0, vx: 0.15, vy: 0 })

  const items = useMemo(() => {
    const flat = skillGroups.flatMap((g) => g.items.map((name) => ({ name, group: g.name, color: g.color })))
    // Fibonacci sphere, so labels are spread evenly
    const N = flat.length
    const golden = Math.PI * (3 - Math.sqrt(5))
    return flat.map((it, i) => {
      const y = 1 - (i / (N - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      const th = golden * i
      return { ...it, pos: [Math.cos(th) * r * SKILL_RADIUS, y * SKILL_RADIUS, Math.sin(th) * r * SKILL_RADIUS] }
    })
  }, [])
  const groups = useMemo(
    () => skillGroups.map((g) => ({ name: g.name, color: g.color, points: items.filter((it) => it.group === g.name).map((it) => it.pos) })),
    [items],
  )

  useEffect(() => {
    const move = (e) => {
      const d = drag.current
      if (!d.on) return
      d.vx = (e.clientX - d.x) * 0.006
      d.vy = (e.clientY - d.y) * 0.006
      d.x = e.clientX
      d.y = e.clientY
    }
    const up = () => {
      if (drag.current.on) setUI({ cursor: null })
      drag.current.on = false
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [])

  useFrame((_, dt) => {
    const g = spin.current
    if (!g) return
    const d = drag.current
    if (!d.on) {
      d.vx = THREE.MathUtils.damp(d.vx, 0.12 * dt * 4, 2, dt)
      d.vy = THREE.MathUtils.damp(d.vy, 0, 2, dt)
    }
    g.rotation.y += d.vx
    g.rotation.x = THREE.MathUtils.clamp(g.rotation.x + d.vy, -0.9, 0.9)
  })

  return (
    <group position={SKILLS}>
      <group ref={spin}>
        {groups.map((g) => (
          <Wires key={g.name} group={g.name} color={g.color} points={g.points} />
        ))}
        <Nodes items={items} />
        {items.map((it) => (
          <Label key={it.name} item={it} />
        ))}
        {/* orbit rings */}
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[Math.PI / 2 + i * 0.6, i * 0.9, 0]}>
            <torusGeometry args={[SKILL_RADIUS * 1.02, 0.004, 6, 200]} />
            <meshBasicMaterial color={[0.35, 0.55, 1.2]} toneMapped={false} transparent opacity={0.22} />
          </mesh>
        ))}
      </group>
      <Core />
      {/* invisible grab sphere */}
      <mesh
        onPointerDown={(e) => {
          e.stopPropagation()
          drag.current.on = true
          drag.current.x = e.clientX
          drag.current.y = e.clientY
          setUI({ cursor: 'Drag' })
        }}
        onPointerOver={() => !drag.current.on && setUI({ cursor: 'Drag' })}
        onPointerOut={() => !drag.current.on && setUI({ cursor: null })}
      >
        <sphereGeometry args={[SKILL_RADIUS * 1.08, 32, 32]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  )
}
