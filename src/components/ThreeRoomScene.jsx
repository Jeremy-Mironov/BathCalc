import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

function createRoomFallback() {
  const room = new THREE.Group()

  const width = 8
  const height = 3.2
  const depth = 8

  const ceilingMaterial = new THREE.MeshBasicMaterial({
    color: 0xdddddd,
    side: THREE.DoubleSide,
  })

  const wallMaterial = new THREE.MeshBasicMaterial({
    color: 0xb3b3b3,
    side: THREE.DoubleSide,
  })

  const floorMaterial = new THREE.MeshBasicMaterial({
    color: 0x949494,
    side: THREE.DoubleSide,
  })

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    floorMaterial,
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0

  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    ceilingMaterial,
  )
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.y = height

  const backWall = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    wallMaterial,
  )
  backWall.position.set(0, height / 2, -depth / 2)

  const frontWall = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    wallMaterial,
  )
  frontWall.rotation.y = Math.PI
  frontWall.position.set(0, height / 2, depth / 2)

  const leftWall = new THREE.Mesh(
    new THREE.PlaneGeometry(depth, height),
    wallMaterial,
  )
  leftWall.rotation.y = Math.PI / 2
  leftWall.position.set(-width / 2, height / 2, 0)

  const rightWall = new THREE.Mesh(
    new THREE.PlaneGeometry(depth, height),
    wallMaterial,
  )
  rightWall.rotation.y = -Math.PI / 2
  rightWall.position.set(width / 2, height / 2, 0)

  room.add(floor)
  room.add(ceiling)
  room.add(backWall)
  room.add(frontWall)
  room.add(leftWall)
  room.add(rightWall)

  return room
}

export default function ThreeRoomScene({
  cameraPreset,
  modelPath = '/models/Room.glb',
  onLoadProgress,
  onSceneReady,
}) {
  const containerRef = useRef(null)
  const targetRef = useRef(cameraPreset)

  useEffect(() => {
    targetRef.current = cameraPreset
  }, [cameraPreset])

  useEffect(() => {
    if (!containerRef.current) {
      return undefined
    }

    onLoadProgress?.(0)
    onSceneReady?.(false)

    const container = containerRef.current
    const initialTarget = targetRef.current

    const scene = new THREE.Scene()

    const camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / container.clientHeight,
      0.1,
      200,
    )
    camera.position.set(...initialTarget.position)

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(container.clientWidth, container.clientHeight)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearAlpha(0)
    container.appendChild(renderer.domElement)

    const topLight = new THREE.DirectionalLight(0xffffff, 2)
    topLight.position.set(0, 8, 0)
    scene.add(topLight)

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.55)
    scene.add(ambientLight)

    const fillLight = new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 0.65)
    scene.add(fillLight)

    const sideLight = new THREE.DirectionalLight(0xffffff, 0.75)
    sideLight.position.set(-6, 4, -3)
    scene.add(sideLight)

    const cameraLookAt = new THREE.Vector3(...initialTarget.lookAt)
    camera.lookAt(cameraLookAt)

    let roomObject = null
    const loader = new GLTFLoader()

    loader.load(
      modelPath,
      (gltf) => {
        roomObject = gltf.scene
        roomObject.traverse((child) => {
          if (!child.isMesh) {
            return
          }

          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material]

          materials.forEach((material) => {
            if (!material) {
              return
            }

            if (material.isMeshStandardMaterial || material.isMeshPhysicalMaterial) {
              material.metalness = Math.min(material.metalness ?? 0, 0.55)
              material.roughness = Math.max(material.roughness ?? 0.6, 0.35)
              material.envMapIntensity = Math.max(material.envMapIntensity ?? 1, 0.85)
              material.needsUpdate = true
            }
          })
        })
        scene.add(roomObject)
        onLoadProgress?.(100)
        onSceneReady?.(true)
      },
      (event) => {
        if (!event || !event.total) {
          return
        }

        const percent = Math.min(100, Math.round((event.loaded / event.total) * 100))
        onLoadProgress?.(percent)
      },
      (error) => {
        console.error(`Failed to load GLB model: ${modelPath}`, error)
        roomObject = createRoomFallback()
        scene.add(roomObject)
        onLoadProgress?.(100)
        onSceneReady?.(true)
      },
    )

    const smoothCameraPosition = new THREE.Vector3(...initialTarget.position)
    const smoothLookAt = new THREE.Vector3(...initialTarget.lookAt)
    const desiredCamera = new THREE.Vector3(...initialTarget.position)
    const desiredLookAt = new THREE.Vector3(...initialTarget.lookAt)
    const clock = new THREE.Clock()

    let frameId = null

    const animate = () => {
      const delta = clock.getDelta()
      const smoothing = 1 - Math.exp(-7 * delta)
      const target = targetRef.current
      desiredCamera.set(...target.position)
      desiredLookAt.set(...target.lookAt)

      smoothCameraPosition.lerp(desiredCamera, smoothing)
      smoothLookAt.lerp(desiredLookAt, smoothing)

      camera.position.copy(smoothCameraPosition)
      camera.lookAt(smoothLookAt)

      renderer.render(scene, camera)
      frameId = window.requestAnimationFrame(animate)
    }

    animate()

    const onResize = () => {
      const width = container.clientWidth
      const height = container.clientHeight
      camera.aspect = width / Math.max(height, 1)
      camera.updateProjectionMatrix()
      renderer.setSize(width, height)
    }

    window.addEventListener('resize', onResize)

    return () => {
      window.removeEventListener('resize', onResize)

      if (frameId) {
        window.cancelAnimationFrame(frameId)
      }

      scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose()
          if (Array.isArray(obj.material)) {
            obj.material.forEach((material) => material.dispose())
          } else {
            obj.material?.dispose()
          }
        }
      })

      renderer.dispose()
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement)
      }
    }
  }, [modelPath, onLoadProgress, onSceneReady])

  return (
    <div className="threeSceneWrap">
      <div className="threeScene" ref={containerRef} />
    </div>
  )
}
