import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { easing } from 'maath'
import { state } from '../../store'
import { simplex } from '../glsl'
import { BLACKHOLE } from '../layout'
import mono from '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff?url'

/*
 * Finale: a deploy portal. A swirling data disk feeds a ring of HUD dials; a progress arc fills
 * as you reach the end of the film and the core reads "deployed".
 * Uniforms are always written through the material ref (R3F can hand a material a copy).
 */

const diskVert = /* glsl */ `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `
const diskFrag = /* glsl */ `
  uniform float uTime; uniform float uInner; uniform float uOuter; uniform float uBright;
  varying vec3 vPos;
  ${simplex}
  void main(){
    float r = length(vPos.xy);
    float a = atan(vPos.y, vPos.x);
    float u = (r - uInner) / (uOuter - uInner);
    float swirl = a + uTime * (1.4 / (0.4 + u * 2.5)) + u * 6.0;
    float n = snoise(vec3(cos(swirl) * 2.5, sin(swirl) * 2.5, u * 6.0 - uTime * 0.3));
    // quantised into "data lanes" so the disk reads as streaming bits, not gas
    float lanes = step(0.35, fract(u * 18.0));
    float bits = step(0.45, fract(swirl * 9.0 + n));
    vec3 hot = vec3(0.85, 0.97, 1.0);
    vec3 mid = vec3(0.3, 0.86, 1.0);
    vec3 cool = vec3(0.56, 0.36, 1.0);
    vec3 col = mix(hot, mid, smoothstep(0.0, 0.3, u));
    col = mix(col, cool, smoothstep(0.3, 1.0, u));
    float fade = smoothstep(0.0, 0.06, u) * (1.0 - smoothstep(0.45, 1.0, u));
    float i = fade * (0.35 + 0.65 * n) * (0.45 + 0.55 * bits * lanes) * (1.5 - u) * uBright;
    i = max(i, 0.0);
    gl_FragColor = vec4(col * i * 2.2, clamp(i, 0.0, 1.0));
  }`

function Disk({ inner, outer, bright = 1, ...props }) {
  const mat = useRef()
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uInner: { value: inner }, uOuter: { value: outer }, uBright: { value: bright } }),
    [inner, outer, bright],
  )
  useFrame((_, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value += dt
  })
  return (
    <mesh {...props}>
      <ringGeometry args={[inner, outer, 256, 8]} />
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        vertexShader={diskVert}
        fragmentShader={diskFrag}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}

const dialVert = /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `
/** HUD dial: dashes, ticks or a progress arc, all from the angle around the ring. */
const dialFrag = /* glsl */ `
  uniform float uTime; uniform float uMode; uniform float uSpeed; uniform float uCount; uniform float uFill;
  uniform vec3 uA; uniform vec3 uB;
  varying vec2 vP;
  void main(){
    float a = atan(vP.y, vP.x) / 6.2831853 + 0.5;       // 0..1 around
    float ar = fract(a + uTime * uSpeed);
    vec3 col = mix(uA, uB, a);
    float m;
    if (uMode < 0.5) m = step(0.42, fract(ar * uCount));                   // dashes
    else if (uMode < 1.5) m = step(0.82, fract(ar * uCount)) * 0.9 + 0.1;  // ticks
    else {                                                                  // progress arc from 12 o'clock
      float p = fract(0.25 - a + 1.0);
      m = step(p, uFill);
      col = mix(uA, uB, p);
    }
    gl_FragColor = vec4(col * m * 1.4, m);
  }`

function Dial({ inner, outer, mode = 0, speed = 0.02, count = 48, a = '#4de1ff', b = '#7c5cff', fill }) {
  const mat = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uMode: { value: mode },
      uSpeed: { value: speed },
      uCount: { value: count },
      uFill: { value: 0 },
      uA: { value: new THREE.Color(a) },
      uB: { value: new THREE.Color(b) },
    }),
    [mode, speed, count, a, b],
  )
  useFrame((s) => {
    const u = mat.current?.uniforms
    if (!u) return
    u.uTime.value = s.clock.elapsedTime
    if (fill) u.uFill.value = fill.current
  })
  return (
    <mesh>
      <ringGeometry args={[inner, outer, 256, 1]} />
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        vertexShader={dialVert}
        fragmentShader={dialFrag}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  )
}

/** Faces the camera: the dials, the progress arc and the core read-out. */
function Portal() {
  const ref = useRef()
  const fill = useRef(0)
  const status = useRef()
  const pct = useRef()
  const camera = useThree((s) => s.camera)
  useFrame((_, dt) => {
    if (ref.current) ref.current.quaternion.copy(camera.quaternion)
    const target = THREE.MathUtils.smoothstep(state.t, 7.0, 7.55)
    fill.current = THREE.MathUtils.damp(fill.current, target, 3, dt)
    const p = Math.round(fill.current * 100)
    if (pct.current && pct.current.text !== `${p}%`) {
      pct.current.text = `${p}%`
      pct.current.sync()
    }
    const done = fill.current > 0.985
    if (status.current) {
      const want = done ? 'deployed' : 'deploying'
      if (status.current.text !== want) {
        status.current.text = want
        status.current.color = done ? '#9ee57a' : '#8ea2c8'
        status.current.sync()
      }
    }
  })
  return (
    <group ref={ref}>
      <mesh position={[0, 0, -0.01]}>
        <circleGeometry args={[1.66, 96]} />
        <meshBasicMaterial color="#04060d" />
      </mesh>
      <Dial inner={1.62} outer={1.7} mode={2} a="#4de1ff" b="#ff4d9d" fill={fill} />
      <Dial inner={1.86} outer={1.9} mode={0} speed={0.03} count={64} a="#7c5cff" b="#4de1ff" />
      <Dial inner={2.05} outer={2.16} mode={1} speed={-0.008} count={120} a="#4de1ff" b="#c792ea" />
      <Dial inner={3.25} outer={3.28} mode={0} speed={-0.015} count={24} a="#ff4d9d" b="#7c5cff" />
      <Text font={mono} fontSize={0.15} color="#8ea2c8" anchorX="center" anchorY="middle" position={[0, 0.62, 0]}>
        $ git push origin main
      </Text>
      <Text ref={pct} font={mono} fontSize={0.62} color="#e9f6ff" anchorX="center" anchorY="middle" position={[0, 0.02, 0]} letterSpacing={-0.04}>
        0%
      </Text>
      <Text ref={status} font={mono} fontSize={0.15} color="#8ea2c8" anchorX="center" anchorY="middle" position={[0, -0.6, 0]} letterSpacing={0.12}>
        deploying
      </Text>
    </group>
  )
}

/** Bits spiralling into the portal: small square "pixels" in syntax colours. */
function Stream({ count = 1600 }) {
  const mat = useRef()
  const geo = useMemo(() => {
    const p = new Float32Array(count * 3)
    const s = new Float32Array(count)
    for (let i = 0; i < count; i++) s[i] = Math.random()
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(s, 1))
    return g
  }, [count])
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), [])
  useFrame((_, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value += dt
  })
  return (
    <points geometry={geo} frustumCulled={false} rotation={[-1.32, 0, 0.18]}>
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={/* glsl */ `
          attribute float aSeed; uniform float uTime; varying float vA; varying vec3 vC;
          void main(){
            float life = fract(uTime * (0.04 + aSeed * 0.05) + aSeed * 13.0);
            float r = mix(14.0, 2.0, life * life);
            float a = aSeed * 80.0 + life * (6.0 + aSeed * 8.0);
            vec3 p = vec3(cos(a) * r, sin(a) * r, (aSeed - 0.5) * 0.4 * r * 0.1);
            vA = smoothstep(0.0, 0.2, life) * (1.0 - smoothstep(0.85, 1.0, life));
            float k = fract(aSeed * 7.31);
            vC = k < 0.34 ? vec3(0.3, 0.86, 1.0) : k < 0.6 ? vec3(0.66, 0.5, 1.0) : k < 0.82 ? vec3(0.55, 0.92, 0.45) : vec3(1.0, 0.48, 0.74);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = 46.0 / -mv.z;
          }`}
        fragmentShader={/* glsl */ `varying float vA; varying vec3 vC;
          void main(){ vec2 q = abs(gl_PointCoord - 0.5); float m = step(max(q.x, q.y), 0.32); gl_FragColor = vec4(vC * 1.5, m * vA); }`}
      />
    </points>
  )
}

export default function Finale() {
  const root = useRef()
  useFrame((_, dt) => {
    if (root.current) easing.dampE(root.current.rotation, [state.pointer.y * 0.06, state.pointer.x * 0.1, 0], 0.5, dt)
  })
  return (
    <group position={BLACKHOLE}>
      <group ref={root}>
        {/* data disk, nearly edge-on */}
        <Disk inner={2.2} outer={7.5} rotation={[-1.32, 0, 0.18]} bright={0.8} />
        <Portal />
        <Stream />
      </group>
    </group>
  )
}
