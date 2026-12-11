import { forwardRef, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Image, RoundedBox, Text } from '@react-three/drei'
import * as THREE from 'three'
import { easing } from 'maath'
import { products } from '../../data'
import { setUI, state } from '../../store'
import { SCREEN, SCREENS } from '../layout'
import { liveIndex } from '../../timeline'
import mono from '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff?url'
import display from '@fontsource/geist-sans/files/geist-sans-latin-800-normal.woff?url'

/** macOS-style window bar: traffic lights, URL pill and a live badge. */
function BrowserBar({ w, h, product }) {
  const y = h / 2 + 0.32
  return (
    <group position={[0, y, 0]}>
      {['#ff5f57', '#febc2e', '#28c840'].map((c, i) => (
        <mesh key={c} position={[-w / 2 + 0.12 + i * 0.2, 0, 0]}>
          <circleGeometry args={[0.055, 24]} />
          <meshBasicMaterial color={c} toneMapped={false} />
        </mesh>
      ))}
      <mesh position={[-w / 2 + 0.78 + 1.45, 0, -0.005]}>
        <planeGeometry args={[2.9, 0.24]} />
        <meshBasicMaterial color="#131a2b" transparent opacity={0.85} />
      </mesh>
      <Text font={mono} fontSize={0.1} color="#a9bbdf" anchorX="left" anchorY="middle" position={[-w / 2 + 0.9, 0, 0]}>
        {`https://${product.host}`}
      </Text>
      <Text font={mono} fontSize={0.11} color={product.color} anchorX="right" anchorY="middle" position={[w / 2 - 0.05, 0, 0]} letterSpacing={0.12}>
        {'LIVE'}
      </Text>
      <mesh position={[w / 2 - 0.62, 0, 0]}>
        <circleGeometry args={[0.045, 20]} />
        <meshBasicMaterial color={product.color} toneMapped={false} />
      </mesh>
    </group>
  )
}

/** Nameplate under each screen, so every product reads in the wide shot. */
const Nameplate = forwardRef(function Nameplate({ w, h, product, index }, ref) {
  const y = -h / 2 - 0.36
  return (
    <group ref={ref} position={[0, y, 0.05]}>
      <Text font={mono} fontSize={0.12} color={product.color} anchorX="left" anchorY="middle" position={[-w / 2, 0, 0]} letterSpacing={0.1}>
        {`0${index + 1} /`}
      </Text>
      <Text font={display} fontSize={0.3} color="#ffffff" anchorX="left" anchorY="middle" position={[-w / 2 + 0.5, 0.02, 0]} letterSpacing={-0.01}>
        {product.name}
      </Text>
      <Text font={mono} fontSize={0.095} color="#8ea2c8" anchorX="left" anchorY="middle" position={[-w / 2 + 0.5, -0.28, 0]} letterSpacing={0.08}>
        {product.kicker.toUpperCase()}
      </Text>
      <mesh position={[0, -0.5, 0]}>
        <planeGeometry args={[w, 0.012]} />
        <meshBasicMaterial color={product.color} toneMapped={false} transparent opacity={0.85} />
      </mesh>
    </group>
  )
})

/** Volumetric light cone shining down on a screen. */
function Beam({ color, height = 9 }) {
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color(color).multiplyScalar(1.4) }, uOpacity: { value: 0.0 } }), [color])
  return (
    <mesh position={[0, height / 2 - 0.2, -0.6]}>
      <cylinderGeometry args={[0.35, 3.6, height, 48, 1, true]} />
      <shaderMaterial
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
        vertexShader={/* glsl */ `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*mv; }`}
        fragmentShader={/* glsl */ `uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
          void main(){ float edge = pow(abs(dot(vN, vV)), 1.5); float a = vUv.y * vUv.y * edge * uOpacity; gl_FragColor = vec4(uColor, a); }`}
        onUpdate={(m) => (m.userData.u = uniforms)}
      />
    </mesh>
  )
}

function Screen({ index, product, layout }) {
  const tilt = useRef()
  const glow = useRef()
  const beam = useRef()
  const img = useRef()
  const plate = useRef()
  const plateOpacity = useRef(1)
  const [hover, setHover] = useState(false)
  const color = useMemo(() => new THREE.Color(product.color), [product.color])

  useFrame((s, dt) => {
    const active = liveIndex(state.t)
    const focus = active === -1 ? 0.6 : active === index ? 1 : 0.04
    if (tilt.current) {
      const px = hover ? s.pointer.x : 0
      const py = hover ? s.pointer.y : 0
      easing.dampE(tilt.current.rotation, [-py * 0.12, px * 0.18, 0], 0.25, dt)
      easing.damp3(tilt.current.scale, hover ? 1.04 : 1, 0.2, dt)
      tilt.current.position.y = Math.sin(s.clock.elapsedTime * 0.8 + index * 2) * 0.12
    }
    if (glow.current) easing.damp(glow.current.material, 'opacity', 0.1 + focus * 0.9, 0.3, dt)
    if (img.current) {
      const c = 0.1 + focus * 0.75
      easing.dampC(img.current.material.color, new THREE.Color(c, c, c), 0.3, dt)
    }
    // neighbours' nameplates step back while another product is in focus
    plateOpacity.current = THREE.MathUtils.damp(plateOpacity.current, active === -1 || active === index ? 1 : 0.06, 6, dt)
    if (plate.current) plate.current.visible = plateOpacity.current > 0.12
    plate.current?.traverse((o) => {
      if (!o.isMesh) return
      if ('fillOpacity' in o) o.fillOpacity = plateOpacity.current
      else o.material.opacity = plateOpacity.current * 0.85
    })
    const beamMat = beam.current?.children?.[0]?.material
    if (beamMat) easing.damp(beamMat.uniforms.uOpacity, 'value', focus > 0.9 ? 0.55 : 0.08, 0.4, dt)
  })

  const { w, h } = SCREEN
  return (
    <group position={layout.pos} rotation={[0, layout.rotY, 0]}>
      <group ref={beam}>
        <Beam color={product.color} />
      </group>
      <group
        ref={tilt}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          setUI({ cursor: 'Open' })
        }}
        onPointerOut={() => {
          setHover(false)
          setUI({ cursor: null })
        }}
        onClick={(e) => {
          e.stopPropagation()
          window.open(product.url, '_blank', 'noopener')
        }}
      >
        {/* glow halo behind the device */}
        <mesh ref={glow} position={[0, 0.21, -0.12]}>
          <planeGeometry args={[w + 1.0, h + 1.3]} />
          <shaderMaterial
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            uniforms={{ uColor: { value: color.clone().multiplyScalar(2) } }}
            vertexShader={/* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `}
            fragmentShader={/* glsl */ `uniform vec3 uColor; varying vec2 vUv;
              float sdBox(vec2 p, vec2 b){ vec2 d = abs(p)-b; return length(max(d,0.0)) + min(max(d.x,d.y),0.0); }
              void main(){ vec2 p = vUv - 0.5; float d = sdBox(p, vec2(0.40, 0.36)); float a = smoothstep(0.1, 0.0, d) * smoothstep(-0.05, 0.02, d); gl_FragColor = vec4(uColor, a); }`}
          />
        </mesh>
        {/* device body */}
        <RoundedBox args={[w + 0.24, h + 0.66, 0.16]} radius={0.1} smoothness={4} position={[0, 0.21, -0.09]}>
          <meshStandardMaterial color="#0b0e18" metalness={0.85} roughness={0.25} />
        </RoundedBox>
        <Image ref={img} url={product.image} scale={[w, h]} radius={0.06} position={[0, 0, 0.001]} toneMapped={false} />
        <BrowserBar w={w} h={h} product={product} />
        <Nameplate ref={plate} w={w} h={h} product={product} index={index} />
      </group>
    </group>
  )
}

export default function Live() {
  return (
    <group>
      {products.map((p, k) => (
        <Screen key={p.id} index={k} product={p} layout={SCREENS[k]} />
      ))}
      <ambientLight intensity={0.5} />
      <spotLight position={[0, 9, -178]} angle={0.8} penumbra={1} intensity={120} color="#9ad8ff" distance={30} />
    </group>
  )
}
