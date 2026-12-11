import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { easing } from 'maath'
import { state } from '../../store'
import { MIND } from '../layout'
import mono from '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff?url'

const WEEKS = 22
const DAYS = 7
const CELL = 0.21
const FOOT = 0.155

/** Deterministic pseudo-random so the skyline is the same on every visit. */
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/**
 * Activity skyline: a contribution heatmap extruded into glowing 3D bars. The bars rise in a
 * wave when the chapter opens and a scanner sweeps across the weeks. All per-bar work happens
 * in one instanced draw call.
 */
export default function Mind() {
  const group = useRef()
  const board = useRef()
  const mat = useRef()

  const geo = useMemo(() => {
    const box = new THREE.BoxGeometry(1, 1, 1)
    box.translate(0, 0.5, 0)
    const g = new THREE.InstancedBufferGeometry()
    g.index = box.index
    g.setAttribute('position', box.getAttribute('position'))
    g.setAttribute('normal', box.getAttribute('normal'))
    const n = WEEKS * DAYS
    const off = new Float32Array(n * 3)
    const act = new Float32Array(n)
    const week = new Float32Array(n)
    const r = rng(7)
    for (let w = 0; w < WEEKS; w++) {
      // busier towards recent weeks, with a few sprint weeks
      const trend = 0.25 + (w / WEEKS) * 0.45
      const sprint = r() < 0.18 ? 0.35 : 0
      for (let d = 0; d < DAYS; d++) {
        const i = w * DAYS + d
        const weekend = d === 0 || d === 6 ? 0.45 : 1
        let a = (trend + sprint) * weekend * (0.35 + r() * 0.9)
        if (r() < 0.12) a *= 0.15 // quiet days
        a = Math.min(1, a)
        off.set([(w - (WEEKS - 1) / 2) * CELL, 0, (d - (DAYS - 1) / 2) * CELL], i * 3)
        act[i] = a
        week[i] = w
      }
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3))
    g.setAttribute('aAct', new THREE.InstancedBufferAttribute(act, 1))
    g.setAttribute('aWeek', new THREE.InstancedBufferAttribute(week, 1))
    g.instanceCount = n
    return g
  }, [])

  const uniforms = useMemo(() => ({ uGrow: { value: 0 }, uTime: { value: 0 }, uScan: { value: 0 } }), [])

  useFrame((s, dt) => {
    // write to the material's own uniforms: R3F may hand the material a copy of the memo object
    const u = mat.current?.uniforms
    if (!u) return
    u.uTime.value = s.clock.elapsedTime
    u.uScan.value = ((s.clock.elapsedTime * 0.12) % 1.4) * WEEKS - 0.2 * WEEKS
    const target = THREE.MathUtils.smoothstep(state.t, 0.72, 1.12)
    easing.damp(u.uGrow, 'value', target, 0.35, dt)
    if (group.current) {
      easing.dampE(group.current.rotation, [0.3 - state.pointer.y * 0.1, 0.32 + state.pointer.x * 0.25, 0.0], 0.4, dt)
    }
    if (board.current) board.current.visible = u.uGrow.value > 0.002
  })

  return (
    <group position={MIND}>
      <group ref={group} position={[-0.4, -0.75, 0]} rotation={[0.3, 0.32, 0]}>
        <group ref={board}>
          <mesh geometry={geo} frustumCulled={false}>
            <shaderMaterial
              ref={mat}
              uniforms={uniforms}
              vertexShader={/* glsl */ `
                attribute vec3 aOffset; attribute float aAct; attribute float aWeek;
                uniform float uGrow; uniform float uScan;
                varying vec3 vN; varying vec3 vL; varying float vAct; varying float vH; varying float vScan;
                void main(){
                  float delay = aWeek / ${WEEKS}.0 * 0.55;
                  float g = clamp((uGrow * 1.55 - delay) / 0.7, 0.0, 1.0);
                  float k = 1.0 - g;
                  g = 1.0 - k * k * k; // not pow(): pow(0.0, y) is unreliable on some D3D drivers
                  float h = (0.05 + aAct * aAct * 1.45 + aAct * 0.35) * g + 0.005;
                  vec3 p = aOffset + vec3(position.x * ${FOOT}, position.y * h, position.z * ${FOOT});
                  vN = normal; vL = position; vAct = aAct; vH = h;
                  vScan = exp(-abs(aWeek - uScan) * 0.9);
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
                }`}
              fragmentShader={/* glsl */ `
                varying vec3 vN; varying vec3 vL; varying float vAct; varying float vH; varying float vScan;
                vec3 ramp(float a){
                  vec3 c0 = vec3(0.09, 0.13, 0.28);
                  vec3 c1 = vec3(0.03, 0.3, 0.26);
                  vec3 c2 = vec3(0.06, 0.62, 0.48);
                  vec3 c3 = vec3(0.12, 0.66, 0.85);
                  vec3 c4 = vec3(0.55, 0.45, 1.0);
                  if (a < 0.25) return mix(c0, c1, a / 0.25);
                  if (a < 0.5) return mix(c1, c2, (a - 0.25) / 0.25);
                  if (a < 0.78) return mix(c2, c3, (a - 0.5) / 0.28);
                  return mix(c3, c4, (a - 0.78) / 0.22);
                }
                void main(){
                  vec3 base = ramp(vAct);
                  vec3 col;
                  if (vN.y > 0.5) {
                    float e = 0.5 - max(abs(vL.x), abs(vL.z));
                    col = base * 1.05 + base * (1.0 - smoothstep(0.0, 0.06, e)) * 0.9;
                  } else {
                    float shade = abs(vN.z) > 0.5 ? 0.72 : 0.42;
                    float y = vL.y;
                    float rim = 1.0 - smoothstep(0.0, 0.035, (1.0 - y) * vH);
                    float edge = 1.0 - smoothstep(0.0, 0.05, 0.5 - max(abs(vL.x), abs(vL.z)));
                    col = base * shade * (0.22 + 0.78 * y) + base * (rim * 1.0 + edge * 0.3);
                  }
                  col += vec3(0.45, 0.85, 1.0) * vScan * (0.2 + vAct) * 0.6;
                  gl_FragColor = vec4(col, 1.0);
                }`}
            />
          </mesh>
          {/* base plate with a faint frame */}
          <mesh position={[0, -0.03, 0]}>
            <boxGeometry args={[WEEKS * CELL + 0.36, 0.05, DAYS * CELL + 0.36]} />
            <meshBasicMaterial color="#070b16" />
          </mesh>
          <mesh position={[0, 0.0, DAYS * CELL * 0.5 + 0.18]}>
            <boxGeometry args={[WEEKS * CELL + 0.36, 0.012, 0.012]} />
            <meshBasicMaterial color="#22d3a6" toneMapped={false} />
          </mesh>
          {['Mon', 'Wed', 'Fri'].map((d, i) => (
            <Text
              key={d}
              font={mono}
              fontSize={0.1}
              color="#5f6f94"
              anchorX="right"
              anchorY="middle"
              rotation={[-Math.PI / 2, 0, 0]}
              position={[-(WEEKS * CELL) / 2 - 0.12, 0.01, (1 + i * 2 - (DAYS - 1) / 2) * CELL]}
            >
              {d}
            </Text>
          ))}
          <Text
            font={mono}
            fontSize={0.13}
            color="#9fb3d9"
            anchorX="left"
            anchorY="bottom"
            rotation={[-Math.PI / 2, 0, 0]}
            position={[-(WEEKS * CELL) / 2, 0.01, -(DAYS * CELL) / 2 - 0.16]}
          >
            {'git log --since="6 months" --graph'}
          </Text>
          <group position={[(WEEKS * CELL) / 2 - 1.05, 0.01, (DAYS * CELL) / 2 + 0.34]} rotation={[-Math.PI / 2, 0, 0]}>
            <Text font={mono} fontSize={0.09} color="#5f6f94" anchorX="right" anchorY="middle" position={[-0.05, 0, 0]}>
              less
            </Text>
            {[0.05, 0.3, 0.55, 0.8, 1].map((a, i) => (
              <mesh key={a} position={[0.06 + i * 0.15, 0, 0]}>
                <planeGeometry args={[0.11, 0.11]} />
                <meshBasicMaterial color={['#172447', '#084d42', '#109e7a', '#1fa8d9', '#8c73ff'][i]} toneMapped={false} />
              </mesh>
            ))}
            <Text font={mono} fontSize={0.09} color="#5f6f94" anchorX="left" anchorY="middle" position={[0.82, 0, 0]}>
              more
            </Text>
          </group>
        </group>
      </group>
    </group>
  )
}

