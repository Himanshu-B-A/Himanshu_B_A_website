import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { easing } from 'maath'
import { state } from '../store'
import { buildPath } from './cameraPath'

const tmpPos = new THREE.Vector3()
const tmpLook = new THREE.Vector3()
const ahead = new THREE.Vector3()

export default function CameraRig() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const aspect = size.width / size.height
  const fov = aspect < 0.85 ? 58 : 42

  const path = useMemo(() => buildPath(aspect, fov), [aspect, fov])
  const look = useRef(new THREE.Vector3(0, 0, 0))
  const roll = useRef(0)
  const smoothT = useRef(0)

  useFrame((_, dt) => {
    const delta = Math.min(dt, 1 / 20)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    // smooth t a little more on top of Lenis so the camera has weight
    easing.damp(smoothT, 'current', state.t, state.reducedMotion ? 0 : 0.06, delta)
    const u = path.param(smoothT.current)
    path.posCurve.getPoint(u, tmpPos)
    path.lookCurve.getPoint(u, tmpLook)

    // hand-held parallax from the pointer
    tmpPos.x += state.pointer.x * 0.45
    tmpPos.y += state.pointer.y * 0.28

    easing.damp3(camera.position, tmpPos, 0.1, delta)
    easing.damp3(look.current, tmpLook, 0.12, delta)
    camera.lookAt(look.current)

    // bank into turns like a drone shot, but only while actually moving: level out at rest
    path.posCurve.getPoint(Math.min(1, u + 0.01), ahead)
    const lateral = THREE.MathUtils.clamp((ahead.x - tmpPos.x) * 0.9, -0.35, 0.35)
    const moving = Math.min(1, Math.abs(state.velocity) / 30)
    easing.damp(roll, 'current', -lateral * moving - state.pointer.x * 0.03, 0.5, delta)
    camera.rotateZ(roll.current)
  })

  return null
}
