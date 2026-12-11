import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { state } from '../store'
import { getCharAtlas } from './codeTheme'

/** Per-chapter accent of the world, blended as the film moves on. */
const TINTS = [
  [0.3, 0.85, 1.0], // origin · cyan
  [0.55, 0.45, 1.0], // mind · violet
  [0.3, 0.85, 1.0], // journey
  [0.35, 0.95, 0.7], // skills · green
  [0.25, 0.85, 0.75], // live · teal
  [0.85, 0.45, 1.0], // archive · magenta
  [0.4, 0.65, 1.0], // voices · blue
  [1.0, 0.6, 0.35], // finale · amber
  [1.0, 0.6, 0.35],
]
/** How strongly the grid floor shows in each chapter. */
const FLOOR = [0.8, 0.75, 0.9, 0.85, 1, 0.9, 0.85, 0.55, 0.55]
/** Floor height per chapter: it rises to become the stage under the live product screens. */
const FLOOR_Y = [-6.5, -6.5, -6.5, -6.5, -2.5, -6.5, -6.5, -6.5, -6.5]

const lerpTable = (table, t) => {
  const i = Math.max(0, Math.min(table.length - 2, Math.floor(t)))
  const f = THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(t - i, 0, 1), 0.6, 1)
  return [i, f]
}

/**
 * The sky is a dome of falling code: columns of glyphs rain down at different speeds,
 * in syntax colours, and rush faster while you scroll. Everything is procedural in one
 * fragment shader (one glyph-atlas lookup per layer), so it costs about one full-screen pass.
 */
export function CodeSky() {
  const camera = useThree((s) => s.camera)
  const mesh = useRef()
  const atlas = useMemo(() => getCharAtlas(), [])
  const uniforms = useMemo(
    () => ({
      uChars: { value: atlas.texture },
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(...TINTS[0]) },
      uGrid: { value: atlas.grid },
    }),
    [atlas],
  )
  const tint = useMemo(() => new THREE.Color(), [])
  const next = useMemo(() => new THREE.Color(), [])
  useFrame((_, dt) => {
    if (!mesh.current) return
    mesh.current.position.copy(camera.position)
    const v = Math.min(1, Math.abs(state.velocity) / 50)
    uniforms.uTime.value += Math.min(dt, 0.05) * (1 + v * 7)
    const [i, f] = lerpTable(TINTS, state.t)
    tint.setRGB(...TINTS[i]).lerp(next.setRGB(...TINTS[i + 1]), f)
    uniforms.uTint.value.lerp(tint, 1 - Math.exp(-dt * 3))
    mesh.current.rotation.y = state.t * 0.12
  })

  return (
    <mesh ref={mesh} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[160, 48, 24]} />
      <shaderMaterial
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        depthTest={false}
        fog={false}
        vertexShader={/* glsl */ `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`}
        fragmentShader={/* glsl */ `
          uniform sampler2D uChars; uniform float uTime; uniform vec3 uTint; uniform float uGrid;
          varying vec3 vDir;
          float h11(float n){ return fract(sin(n * 91.345) * 47453.5453); }
          float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          vec3 syntax(float h){
            if (h < 0.34) return vec3(0.30, 0.86, 1.00);   // cyan · functions
            if (h < 0.58) return vec3(0.66, 0.50, 1.00);   // violet · keywords
            if (h < 0.80) return vec3(0.55, 0.92, 0.45);   // green · strings
            return vec3(1.00, 0.48, 0.74);                 // pink · numbers
          }
          // one layer of rain; returns colour, cols = columns around the full circle
          vec3 rain(float lon, float lat, float cols, float seed, float gain){
            float cw = 6.2831853 / cols;
            vec2 g = vec2(lon / cw, lat / (cw * 1.45));
            vec2 cell = floor(g); vec2 local = fract(g);
            float hc = h11(cell.x * 1.37 + seed);
            if (h11(cell.x * 2.91 + seed * 3.1) > 0.42) return vec3(0.0);   // ~42% of columns rain
            float speed = 2.2 + hc * 7.0;
            float period = 34.0 + floor(hc * 40.0);
            float head = -(uTime * speed + hc * 400.0);
            float d = mod(cell.y - head, period);                           // rows above the falling head
            float trail = 7.0 + hc * 16.0;
            if (d > trail) return vec3(0.0);
            float k = pow(clamp(1.0 - d / trail, 0.0, 1.0), 1.7);
            float flick = floor(uTime * (1.5 + hc * 3.0) + h21(cell.yx) * 9.0);
            float gi = floor(h21(cell + flick * 0.173 + seed) * 64.0);
            vec2 at = vec2(mod(gi, uGrid), floor(gi / uGrid));
            vec2 uv = vec2((at.x + 0.1 + local.x * 0.8) / uGrid, 1.0 - (at.y + 0.9 - local.y * 0.8) / uGrid);
            vec2 dx = dFdx(g) * 0.8 / uGrid; vec2 dy = dFdy(g) * 0.8 / uGrid;
            float a = textureGrad(uChars, uv, dx, dy).a;
            vec3 c = mix(syntax(h11(cell.x * 5.7 + seed)), uTint, 0.35);
            vec3 headCol = vec3(0.85, 0.97, 1.0);
            c = mix(c, headCol, step(d, 1.0) * 0.85);
            return c * a * k * gain;
          }
          void main(){
            vec3 d = normalize(vDir);
            float lon = atan(d.x, -d.z + 1e-5) + 3.1415926;
            float lat = asin(clamp(d.y, -1.0, 1.0));
            float band = 1.0 - smoothstep(0.25, 1.15, abs(lat));
            vec3 col = vec3(0.006, 0.008, 0.018);
            col += uTint * exp(-abs(lat) * 5.0) * 0.07;                    // horizon glow
            col += rain(lon, lat, 300.0, 1.0, 0.24) * band;
            col += rain(lon + 0.01, lat, 520.0, 7.0, 0.1) * band;            // deeper, finer layer
            gl_FragColor = vec4(clamp(col, 0.0, 4.0), 1.0);
          }`}
      />
    </mesh>
  )
}

/**
 * A glowing circuit-board floor under the whole film. Grid lines are drawn per pixel in world
 * space with fwidth anti-aliasing, and data pulses run along some of the lines.
 */
export function GridFloor() {
  const camera = useThree((s) => s.camera)
  const mesh = useRef()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(...TINTS[0]) },
      uOpacity: { value: 1 },
      uCam: { value: new THREE.Vector3() },
    }),
    [],
  )
  const tint = useMemo(() => new THREE.Color(), [])
  const next = useMemo(() => new THREE.Color(), [])
  useFrame((_, dt) => {
    if (!mesh.current) return
    const [k, h] = lerpTable(FLOOR_Y, state.t)
    const y = THREE.MathUtils.lerp(FLOOR_Y[k], FLOOR_Y[k + 1], h)
    mesh.current.position.set(camera.position.x, y, camera.position.z)
    uniforms.uCam.value.copy(camera.position)
    uniforms.uTime.value += Math.min(dt, 0.05)
    const [i, f] = lerpTable(TINTS, state.t)
    tint.setRGB(...TINTS[i]).lerp(next.setRGB(...TINTS[i + 1]), f)
    uniforms.uTint.value.lerp(tint, 1 - Math.exp(-dt * 3))
    const [j, g] = lerpTable(FLOOR, state.t)
    const o = THREE.MathUtils.lerp(FLOOR[j], FLOOR[j + 1], g)
    uniforms.uOpacity.value = THREE.MathUtils.damp(uniforms.uOpacity.value, o, 4, dt)
    mesh.current.visible = uniforms.uOpacity.value > 0.01
  })

  return (
    <mesh ref={mesh} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-5} frustumCulled={false}>
      <planeGeometry args={[320, 320]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        fog={false}
        blending={THREE.AdditiveBlending}
        vertexShader={/* glsl */ `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`}
        fragmentShader={/* glsl */ `
          uniform float uTime; uniform vec3 uTint; uniform float uOpacity; uniform vec3 uCam;
          varying vec3 vWorld;
          float h11(float n){ return fract(sin(n * 78.233) * 43758.5453); }
          float grid(vec2 p, float w){ vec2 g = abs(fract(p - 0.5) - 0.5) / max(fwidth(p) * w, vec2(1e-4)); return 1.0 - min(min(g.x, g.y), 1.0); }
          float pulse(float line, float along, float lineMask){
            float h = h11(line);
            if (h < 0.55) return 0.0;
            float len = 26.0 + h * 30.0;
            float head = fract(h * 13.0 + uTime * (0.06 + h * 0.08)) * len;
            float d = mod(head - along, len);
            return lineMask * ((1.0 - smoothstep(0.0, 7.0, d)) * 0.8 + step(d, 0.35) * 0.9);
          }
          void main(){
            vec2 p = vWorld.xz / 2.0;
            vec2 aa = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(1e-4));
            float lx = 1.0 - min(aa.x, 1.0);                  // lines of constant x (run along z)
            float lz = 1.0 - min(aa.y, 1.0);
            float minor = max(lx, lz);
            float major = grid(vWorld.xz / 10.0, 1.6);
            float pl = pulse(floor(p.x + 0.5), p.y, lx) + pulse(floor(p.y + 0.5) + 311.0, -p.x, lz);
            float dist = length(vWorld.xz - uCam.xz);
            float fade = exp(-dist * 0.042) * smoothstep(0.0, 6.0, dist);
            vec3 c = uTint * (minor * 0.11 + major * 0.27) + mix(uTint, vec3(1.0), 0.45) * pl * 0.9;
            gl_FragColor = vec4(c * fade * uOpacity, 1.0);
          }`}
      />
    </mesh>
  )
}

/** Light-speed streaks that appear when you scroll fast. They ride with the camera. */
export function Warp({ count = 420 }) {
  const group = useRef()
  const camera = useThree((s) => s.camera)
  const geo = useMemo(() => {
    const pos = new Float32Array(count * 2 * 3)
    const end = new Float32Array(count * 2)
    const seed = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = 2.2 + Math.random() * 9
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      const z = Math.random() * 70
      for (let k = 0; k < 2; k++) {
        pos.set([x, y, z], (i * 2 + k) * 3)
        end[i * 2 + k] = k
        seed[i * 2 + k] = Math.random()
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [count])
  const uniforms = useMemo(() => ({ uOffset: { value: 0 }, uStretch: { value: 0 }, uAlpha: { value: 0 } }), [])
  useFrame((_, dt) => {
    const v = Math.min(1, Math.abs(state.velocity) / 55)
    uniforms.uOffset.value += dt * (4 + v * 90) * Math.sign(state.velocity || 1)
    uniforms.uStretch.value = THREE.MathUtils.damp(uniforms.uStretch.value, 0.2 + v * 9, 6, dt)
    uniforms.uAlpha.value = THREE.MathUtils.damp(uniforms.uAlpha.value, v * 0.9, 5, dt)
    if (group.current) {
      group.current.position.copy(camera.position)
      group.current.quaternion.copy(camera.quaternion)
    }
  })
  return (
    <group ref={group}>
      <lineSegments geometry={geo} frustumCulled={false}>
        <shaderMaterial
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexShader={/* glsl */ `
            attribute float aEnd; attribute float aSeed;
            uniform float uOffset; uniform float uStretch;
            varying float vEnd; varying float vSeed;
            void main(){
              vec3 p = position;
              p.z = mod(p.z + uOffset * (0.6 + aSeed), 70.0) - 62.0;
              p.z -= aEnd * uStretch * (0.5 + aSeed);
              vEnd = aEnd; vSeed = aSeed;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
            }`}
          fragmentShader={/* glsl */ `
            uniform float uAlpha; varying float vEnd; varying float vSeed;
            void main(){
              vec3 c = mix(vec3(0.3,0.88,1.0), vec3(0.75,0.55,1.0), vSeed);
              gl_FragColor = vec4(c * 1.8, (1.0 - vEnd) * uAlpha);
            }`}
        />
      </lineSegments>
    </group>
  )
}

