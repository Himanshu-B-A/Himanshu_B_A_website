import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor, Preload } from '@react-three/drei'
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing'
import { BlendFunction, ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { isTouch, state } from '../store'
import CameraRig from './CameraRig'
import { CodeSky, GridFloor, Warp } from './Atmosphere'
import Origin from './scenes/Origin'
import Mind from './scenes/Mind'
import Journey from './scenes/Journey'
import Skills from './scenes/Skills'
import Live from './scenes/Live'
import Archive from './scenes/Archive'
import Voices from './scenes/Voices'
import Finale from './scenes/Finale'

/** Pointer hits only count on objects that are actually shown (hidden chapters must not catch the mouse). */
const shownOnly = (hits) =>
  hits.filter((h) => {
    for (let o = h.object; o; o = o.parent) if (!o.visible) return false
    return true
  })

/** Only render a scene while the camera is near its chapter(s). */
function Gate({ from, to, children }) {
  const ref = useRef()
  useFrame(() => {
    if (ref.current) ref.current.visible = state.t >= from && state.t <= to
  })
  return <group ref={ref}>{children}</group>
}

function Effects() {
  const ca = useRef()
  const offset = useMemo(() => new THREE.Vector2(0.0004, 0.0004), [])
  useFrame((_, dt) => {
    const v = Math.min(1, Math.abs(state.velocity) / 60)
    const target = 0.0004 + v * 0.006
    const cur = THREE.MathUtils.damp(offset.x, target, 6, dt)
    offset.set(cur, cur * 0.6)
  })
  return (
    <EffectComposer multisampling={0} disableNormalPass>
      <Bloom mipmapBlur intensity={1.15} luminanceThreshold={0.9} luminanceSmoothing={0.2} radius={0.78} />
      {!isTouch && <ChromaticAberration ref={ca} offset={offset} radialModulation modulationOffset={0.25} />}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.22} />
      <Vignette eskil={false} offset={0.22} darkness={0.78} />
    </EffectComposer>
  )
}

function Fog() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    scene.fog = new THREE.FogExp2('#03050b', 0.022)
    scene.background = new THREE.Color('#020309')
  }, [scene])
  return null
}

export default function Experience() {
  // never supersample past the screen's own pixel ratio (that caused the frame-rate see-saw)
  const max = Math.min(window.devicePixelRatio || 1, 1.5)
  const [dpr, setDpr] = useState(max)
  return (
    <Canvas
      className="webgl"
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      camera={{ position: [0, 0, 10], fov: 42, near: 0.1, far: 220 }}
      eventSource={document.getElementById('root')}
      eventPrefix="client"
      onCreated={(s) => s.setEvents({ filter: shownOnly })}
    >
      <PerformanceMonitor
        bounds={() => [45, 58]}
        flipflops={3}
        onDecline={() => setDpr((d) => Math.max(0.7, d - 0.2))}
        onIncline={() => setDpr((d) => Math.min(max, d + 0.1))}
      />
      <Fog />
      <CameraRig />
      <CodeSky />
      <GridFloor />
      <Warp count={isTouch ? 220 : 420} />
      <Suspense fallback={null}>
        <Gate from={-1} to={1.05}>
          <Origin />
        </Gate>
        <Gate from={0.55} to={2.05}>
          <Mind />
        </Gate>
        <Gate from={1.8} to={3.05}>
          <Journey />
        </Gate>
        <Gate from={2.82} to={4.05}>
          <Skills />
        </Gate>
        <Gate from={3.82} to={5.05}>
          <Live />
        </Gate>
        <Gate from={4.82} to={6.05}>
          <Archive />
        </Gate>
        <Gate from={5.8} to={7.1}>
          <Voices />
        </Gate>
        <Gate from={6.78} to={9}>
          <Finale />
        </Gate>
        <Preload all />
      </Suspense>
      <Effects />
    </Canvas>
  )
}
