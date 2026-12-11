import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Image, Text } from '@react-three/drei'
import * as THREE from 'three'
import { easing } from 'maath'
import { projects } from '../../data'
import { scrollToT, setUI, state } from '../../store'
import { archiveFocus, archiveT } from '../../timeline'
import { CAROUSEL } from '../layout'
import syne from '@fontsource/geist-sans/files/geist-sans-latin-700-normal.woff?url'
import mono from '@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff?url'

const N = projects.length

const W = 3.4
const H = 2.15

function Card({ index, project }) {
  const ref = useRef()
  const img = useRef()
  const edge = useRef()
  const [hover, setHover] = useState(false)
  const angle = (index / N) * Math.PI * 2
  const r = CAROUSEL.radius

  useFrame((_, dt) => {
    const d = Math.abs(archiveFocus(state.t) - index)
    const front = 1 - Math.min(1, d)
    if (ref.current) easing.damp3(ref.current.scale, hover ? 1.08 : 0.86 + front * 0.14, 0.2, dt)
    if (img.current) {
      easing.damp(img.current.material, 'grayscale', front > 0.5 || hover ? 0 : 0.85, 0.3, dt)
      const c = 0.3 + front * 0.46 // keeps bright screenshots from glaring
      easing.dampC(img.current.material.color, new THREE.Color(c, c, c), 0.3, dt)
    }
    if (edge.current) easing.damp(edge.current.material, 'opacity', hover ? 1 : 0.15 + front * 0.6, 0.2, dt)
  })

  return (
    <group position={[Math.sin(angle) * r, 0, Math.cos(angle) * r]} rotation={[0, angle, 0]}>
      <group
        ref={ref}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          setUI({ cursor: 'View' })
        }}
        onPointerOut={() => {
          setHover(false)
          setUI({ cursor: null })
        }}
        onClick={(e) => {
          e.stopPropagation()
          const focus = Math.round(archiveFocus(state.t))
          if (focus === index) setUI({ modal: index, cursor: null })
          else scrollToT(archiveT(index))
        }}
      >
        <mesh ref={edge} position={[0, 0, -0.02]}>
          <planeGeometry args={[W + 0.08, H + 0.08]} />
          <meshBasicMaterial color={new THREE.Color(project.color).multiplyScalar(2.5)} toneMapped={false} transparent />
        </mesh>
        <mesh position={[0, 0, -0.03]}>
          <planeGeometry args={[W + 0.04, H + 0.04]} />
          <meshBasicMaterial color="#070910" />
        </mesh>
        <Image ref={img} url={project.image} scale={[W, H]} radius={0.04} toneMapped={false} />
        <Text font={syne} fontSize={0.2} color="#ffffff" anchorX="left" anchorY="top" position={[-W / 2, -H / 2 - 0.14, 0]} maxWidth={W}>
          {project.title}
        </Text>
        <Text font={mono} fontSize={0.1} color={project.color} anchorX="right" anchorY="top" position={[W / 2, -H / 2 - 0.18, 0]} letterSpacing={0.1}>
          {`${String(index + 1).padStart(2, '0')} / ${project.category.toUpperCase()}`}
        </Text>
      </group>
    </group>
  )
}

export default function Archive() {
  const wheel = useRef()
  useFrame((s, dt) => {
    if (!wheel.current) return
    const target = -(archiveFocus(state.t) / N) * Math.PI * 2
    easing.damp(wheel.current.rotation, 'y', target, 0.35, dt)
  })
  return (
    <group position={CAROUSEL.center}>
      <group ref={wheel}>
        {projects.map((p, i) => (
          <Card key={p.title} index={i} project={p} />
        ))}
      </group>
      {/* the pedestal */}
      <mesh position={[0, -1.9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[CAROUSEL.radius - 0.3, CAROUSEL.radius + 0.25, 128]} />
        <meshBasicMaterial color={[0.4, 0.5, 1.8]} toneMapped={false} transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -1.92, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[CAROUSEL.radius + 3, 96]} />
        <meshBasicMaterial color="#060812" transparent opacity={0.85} />
      </mesh>
    </group>
  )
}
