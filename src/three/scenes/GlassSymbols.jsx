import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MeshTransmissionMaterial, useFBO } from '@react-three/drei'
import * as THREE from 'three'
import { Font } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import fontData from '../../assets/geist-mono-800.typeface.json'
import { isTouch, setUI, state } from '../../store'

const font = new Font(fontData)

/**
 * A tiny procedural "studio" for glass and chrome to reflect: coloured light strips in a
 * dark room, prefiltered once with PMREM. No HDR download needed.
 */
function useStudio(gl) {
  return useMemo(() => {
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#05060d')
    const strip = (color, w, h, pos, rot, k = 1) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }),
      )
      m.position.set(...pos)
      m.rotation.set(...rot)
      scene.add(m)
    }
    strip('#ffffff', 10, 1.2, [0, 5, -2], [Math.PI / 2, 0, 0], 3)
    strip('#4de1ff', 1.2, 8, [-6, 0.5, 1], [0, Math.PI / 2, 0], 4)
    strip('#ff4d9d', 1.2, 8, [6, 0.5, 1], [0, -Math.PI / 2, 0], 4)
    strip('#7c5cff', 12, 3, [0, 0, -7], [0, 0, 0], 2.5)
    strip('#8fa8ff', 14, 5, [0, 1.5, 9], [0, Math.PI, 0], 1.1)
    const pmrem = new THREE.PMREMGenerator(gl)
    const tex = pmrem.fromScene(scene, 0.03).texture
    pmrem.dispose()
    scene.traverse((o) => o.isMesh && (o.geometry.dispose(), o.material.dispose()))
    return tex
  }, [gl])
}

/** Extrude a short string as one centred, bevelled geometry. */
function glyphs(text, size, depth) {
  const geo = new TextGeometry(text, {
    font,
    size,
    depth,
    curveSegments: 10,
    bevelEnabled: true,
    bevelThickness: depth * 0.25,
    bevelSize: size * 0.03,
    bevelSegments: 5,
  })
  geo.center()
  geo.computeVertexNormals()
  return geo
}

function GlassGlyph({ text, size, depth, position, phase, buffer, env }) {
  const ref = useRef()
  const spin = useRef(0)
  const geo = useMemo(() => glyphs(text, size, depth), [text, size, depth])
  useFrame((s, dt) => {
    const m = ref.current
    if (!m) return
    const time = s.clock.elapsedTime
    spin.current = THREE.MathUtils.damp(spin.current, 0, 2, dt)
    m.position.set(position[0], position[1] + Math.sin(time * 0.8 + phase) * 0.12, position[2])
    m.rotation.set(
      Math.sin(time * 0.5 + phase) * 0.12 - state.pointer.y * 0.3,
      Math.sin(time * 0.4 + phase * 2) * 0.35 + state.pointer.x * 0.5 + spin.current,
      Math.sin(time * 0.3 + phase) * 0.06,
    )
  })
  return (
    <mesh
      ref={ref}
      geometry={geo}
      onPointerOver={(e) => {
        e.stopPropagation()
        spin.current += Math.PI * 2
        setUI({ cursor: 'Spin' })
      }}
      onPointerOut={() => setUI({ cursor: null })}
    >
      {isTouch ? (
        <meshPhysicalMaterial color="#e8ecff" metalness={1} roughness={0.16} clearcoat={1} iridescence={1} iridescenceIOR={1.6} envMap={env} envMapIntensity={1.6} />
      ) : (
        <MeshTransmissionMaterial
          buffer={buffer}
          resolution={16}
          backsideResolution={16}
          samples={6}
          transmission={1}
          thickness={1.4}
          roughness={0.05}
          ior={1.35}
          chromaticAberration={0.9}
          anisotropicBlur={0.15}
          distortion={0.3}
          distortionScale={0.4}
          temporalDistortion={0.08}
          clearcoat={1}
          clearcoatRoughness={0.05}
          attenuationColor="#c9bcff"
          attenuationDistance={2.5}
          color="#ffffff"
          emissive="#2b2170"
          emissiveIntensity={0.25}
          envMap={env}
          envMapIntensity={2.4}
        />
      )}
    </mesh>
  )
}

/**
 * Glass code symbols floating around the editor. One shared screen buffer feeds every
 * symbol's refraction, so the glass costs a single extra (reduced-size) render.
 */
export default function GlassSymbols({ items }) {
  const group = useRef()
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  const env = useStudio(gl)
  const buffer = useFBO(Math.max(256, Math.round(size.width * 0.6)), Math.max(256, Math.round(size.height * 0.6)))

  useFrame(({ gl, scene, camera }) => {
    if (isTouch || !group.current || state.t > 0.5) return
    group.current.visible = false
    gl.setRenderTarget(buffer)
    gl.clear()
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    group.current.visible = true
  })

  return (
    <group ref={group}>
      {items.map((it, i) => (
        <GlassGlyph key={it.text} {...it} phase={i * 1.7} buffer={buffer.texture} env={env} />
      ))}
    </group>
  )
}
