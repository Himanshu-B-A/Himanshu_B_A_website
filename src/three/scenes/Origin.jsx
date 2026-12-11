import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { easing } from 'maath'
import { state } from '../../store'
import { TUNNEL } from '../layout'
import { ATLAS, SYNTAX, getTokenAtlas, tileOf } from '../codeTheme'
import { EDITOR, Editor, Terminal } from './CodeEditor'
import GlassSymbols from './GlassSymbols'

const TOKEN_COLORS = [SYNTAX.keyword, SYNTAX.string, SYNTAX.type, SYNTAX.prop, SYNTAX.fn, SYNTAX.number, '#e8eeff']

/** Shared material for instanced code tokens (floating field and tunnel walls). */
function useTokenMaterial(vertexBody, extraUniforms = {}) {
  const atlas = getTokenAtlas()
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uAtlas: { value: atlas.texture },
          uGrid: { value: new THREE.Vector2(ATLAS.cols, ATLAS.rows) },
          uCell: { value: atlas.cellAspect },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          ...extraUniforms,
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: /* glsl */ `
          attribute vec2 aTile; attribute vec3 aColor; attribute float aScale; attribute float aSeed;
          attribute vec3 aOffset;
          uniform vec2 uGrid; uniform float uCell; uniform float uTime;
          ${Object.keys(extraUniforms)
            .map((k) => `uniform float ${k};`)
            .join('\n')}
          varying vec2 vUv; varying vec3 vColor; varying float vFade;
          void main(){
            vUv = (uv + aTile) / uGrid;
            vColor = aColor;
            ${vertexBody}
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uAtlas; uniform float uOpacity;
          varying vec2 vUv; varying vec3 vColor; varying float vFade;
          void main(){
            float a = texture2D(uAtlas, vUv).a;
            gl_FragColor = vec4(vColor * 1.5, a * vFade * uOpacity);
          }`,
      }),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )
}

function useTokenGeometry(count, fill) {
  return useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.getAttribute('position'))
    g.setAttribute('uv', base.getAttribute('uv'))
    const off = new Float32Array(count * 3)
    const tile = new Float32Array(count * 2)
    const col = new Float32Array(count * 3)
    const scale = new Float32Array(count)
    const seed = new Float32Array(count)
    const atlas = getTokenAtlas()
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const o = fill(i)
      off.set(o.offset, i * 3)
      tile.set(tileOf((Math.random() * atlas.count) | 0), i * 2)
      c.set(TOKEN_COLORS[(Math.random() * TOKEN_COLORS.length) | 0]).multiplyScalar(0.5 + Math.random() * 0.7)
      col.set([c.r, c.g, c.b], i * 3)
      scale[i] = o.scale
      seed[i] = Math.random()
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3))
    g.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 2))
    g.setAttribute('aColor', new THREE.InstancedBufferAttribute(col, 3))
    g.setAttribute('aScale', new THREE.InstancedBufferAttribute(scale, 1))
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1))
    g.instanceCount = count
    return g
  }, [count]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Code tokens drifting up through the dark behind the editor, streaming at you as you scroll. */
function CodeField({ count = 240 }) {
  const geo = useTokenGeometry(count, () => ({
    // weighted to the right so the name column stays calm
    offset: [(Math.random() - 0.35) * 34, (Math.random() - 0.5) * 22, -4 - Math.random() * 30],
    scale: 0.22 + Math.random() * 0.4,
  }))
  const mat = useTokenMaterial(
    /* glsl */ `
      vec3 p = aOffset;
      p.y = mod(p.y + uTime * (0.25 + aSeed * 0.5) + 11.0, 22.0) - 11.0;
      p.z += uDive * (10.0 + aSeed * 14.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      mv.xy += position.xy * vec2(aScale * uCell, aScale);
      gl_Position = projectionMatrix * mv;
      float z = -mv.z;
      vFade = smoothstep(46.0, 16.0, z) * smoothstep(1.5, 5.0, z) * smoothstep(11.0, 8.0, abs(p.y)) * (0.35 + 0.65 * aSeed);
    `,
    { uDive: { value: 0 } },
  )
  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt
    mat.uniforms.uDive.value = THREE.MathUtils.smoothstep(state.t, 0, 0.55)
    mat.uniforms.uOpacity.value = (1 - THREE.MathUtils.smoothstep(state.t, 0.4, 0.62)) * 0.48
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={-2} />
}

/** The dive: a tunnel walled with code, spinning slowly as the camera flies through. */
function CodeTunnel({ rings = 34, per = 16 }) {
  const { start, end, radius } = TUNNEL
  const geo = useTokenGeometry(rings * per, (i) => {
    const r = Math.floor(i / per)
    const k = i % per
    const z = start + ((end - start) * r) / (rings - 1) + (Math.random() - 0.5) * 0.6
    const a = (k / per) * Math.PI * 2 + r * 0.37 + (Math.random() - 0.5) * 0.25
    return { offset: [a, z, 0], scale: 0.34 + Math.random() * 0.3 }
  })
  const mat = useTokenMaterial(
    /* glsl */ `
      float a = aOffset.x + uTime * (0.05 + 0.04 * sign(aSeed - 0.5));
      vec3 radial = vec3(cos(a), sin(a), 0.0);
      vec3 tangent = vec3(-sin(a), cos(a), 0.0);
      vec3 p = radial * uRadius + vec3(0.0, 0.0, aOffset.y);
      p += tangent * position.x * aScale * uCell + vec3(0.0, 0.0, -1.0) * position.y * aScale;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      float z = -mv.z;
      vFade = smoothstep(34.0, 10.0, z) * smoothstep(0.6, 2.5, z);
    `,
    { uRadius: { value: radius } },
  )
  useFrame((_, dt) => {
    mat.uniforms.uTime.value += dt
    mat.uniforms.uOpacity.value = THREE.MathUtils.smoothstep(state.t, 0.22, 0.46) * 0.95
  })
  return <mesh geometry={geo} material={mat} frustumCulled={false} />
}

/** Thin glowing rings give the code tunnel its structure. */
function Rings() {
  const ref = useRef()
  const { start, end, radius } = TUNNEL
  const count = 12
  const dummy = useMemo(() => new THREE.Object3D(), [])
  useLayoutEffect(() => {
    const a = new THREE.Color('#4de1ff')
    const b = new THREE.Color('#7c5cff')
    for (let i = 0; i < count; i++) {
      ref.current.setColorAt(i, a.clone().lerp(b, i / (count - 1)).multiplyScalar(2))
      dummy.position.set(0, 0, start + ((end - start) * i) / (count - 1))
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    }
    ref.current.instanceColor.needsUpdate = true
    ref.current.instanceMatrix.needsUpdate = true
  }, [count, dummy, start, end])
  useFrame(() => {
    const fade = THREE.MathUtils.smoothstep(state.t, 0.24, 0.46)
    ref.current.material.opacity = fade * 0.5
    ref.current.visible = fade > 0.001
  })
  return (
    <instancedMesh ref={ref} args={[null, null, count]} frustumCulled={false}>
      <torusGeometry args={[radius + 0.25, 0.012, 6, 96]} />
      <meshBasicMaterial toneMapped={false} transparent opacity={0} depthWrite={false} />
    </instancedMesh>
  )
}

/** Where the editor sits for this viewport: right half on wide screens, top centre on phones. */
function useRigLayout() {
  const size = useThree((s) => s.size)
  return useMemo(() => {
    const aspect = size.width / size.height
    const portrait = aspect < 0.85
    if (portrait) {
      const dist = 15
      const tan = Math.tan(THREE.MathUtils.degToRad(29))
      const visW = 2 * dist * tan * aspect
      const scale = Math.min(1.3, (visW * 0.92) / EDITOR.w)
      return { portrait, scale, pos: [0, -0.6 + dist * tan * 0.44, 0], rot: [0.06, 0, 0] }
    }
    const visW = 2 * 10 * Math.tan(THREE.MathUtils.degToRad(21)) * aspect
    const scale = Math.min(1.0, (visW * 0.34) / EDITOR.w)
    return { portrait, scale, pos: [visW * 0.2, 0.35, 0], rot: [0.04, -0.2, 0] }
  }, [size.width, size.height])
}

export default function Origin() {
  const rig = useRef()
  const term = useRef()
  const termStart = useRef(null)
  const L = useRigLayout()
  const lean = useMemo(() => new THREE.Euler(), [])

  useFrame((_, dt) => {
    const g = rig.current
    if (!g) return
    // as the camera rises for the dive, the windows tip back and sink away
    const e = THREE.MathUtils.smoothstep(state.t, 0.05, 0.42)
    lean.set(L.rot[0] - state.pointer.y * 0.06 - e * 0.9, L.rot[1] + state.pointer.x * 0.1, 0)
    easing.dampE(g.rotation, lean, 0.35, dt)
    g.position.set(L.pos[0], L.pos[1] - e * 2.2, L.pos[2] - e * 3)
    g.scale.setScalar(L.scale)
    if (term.current) term.current.visible = !L.portrait
  })

  const { w, h } = EDITOR
  return (
    <>
      <group ref={rig}>
        <Editor onDone={(t) => (termStart.current = t + 0.3)} onRestart={() => (termStart.current = null)} />
        <group ref={term} position={[-w / 2 + 1.3, -h / 2 - 0.1, 0.6]} rotation={[0, 0.06, 0]}>
          <Terminal startAt={termStart} />
        </group>
        {!L.portrait && (
          <GlassSymbols
            items={[
              { text: '</>', size: 0.95, depth: 0.4, position: [w / 2 - 0.35, h / 2 + 0.85, -0.5] },
              { text: '{}', size: 0.74, depth: 0.34, position: [w / 2 - 0.35, -h / 2 + 0.05, 0.85] },
            ]}
          />
        )}
      </group>
      <CodeField />
      <CodeTunnel />
      <Rings />
    </>
  )
}
