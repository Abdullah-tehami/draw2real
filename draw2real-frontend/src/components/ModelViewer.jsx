import { Canvas, useThree, useFrame } from '@react-three/fiber'
import { OrbitControls, Stage, useGLTF, ContactShadows, Environment } from '@react-three/drei'
import { Suspense, useEffect, useState, useRef, useCallback, useMemo } from 'react'
import * as THREE from 'three'
import { Camera, Grid3x3, RotateCw, Pause, Maximize2, ImageIcon } from 'lucide-react'

const ENV_PRESETS = [
  'studio', 'city', 'apartment', 'lobby', 'warehouse',
  'park', 'forest', 'sunset', 'dawn', 'night',
]

const BACKGROUNDS = [
  { label: 'Dark',  value: '#080d08' },
  { label: 'Black', value: '#000000' },
  { label: 'Grey',  value: '#4a4a4a' },
  { label: 'White', value: '#ffffff' },
  { label: 'Blue',  value: '#1a2a3a' },
  { label: 'None',  value: null },     // transparent — good for report figures
]

// direction vectors the camera is placed along, looking back at the target
const VIEWS = {
  front: [0, 0, 1],
  back:  [0, 0, -1],
  left:  [-1, 0, 0],
  right: [1, 0, 0],
  top:   [0, 1, 0],
}

// ------------------------------------------------------------------
function Model({ url, wireframe, onStats }) {
  const { scene } = useGLTF(url)

  useEffect(() => {
    scene.traverse((child) => {
      if (child.isMesh && child.material) {
        child.material.wireframe = wireframe
        child.material.needsUpdate = true
      }
    })
  }, [scene, wireframe])

  useEffect(() => {
    let faces = 0, verts = 0, texSize = null
    scene.traverse((c) => {
      if (c.isMesh && c.geometry) {
        const g = c.geometry
        verts += g.attributes.position?.count || 0
        faces += g.index
          ? g.index.count / 3
          : (g.attributes.position?.count || 0) / 3
        const map = c.material?.map
        if (map?.image?.width) texSize = `${map.image.width}x${map.image.height}`
      }
    })
    onStats?.({ faces: Math.round(faces), verts, texSize })
  }, [scene, onStats])

  return <primitive object={scene} />
}

function LoadingBox() {
  return (
    <mesh rotation={[0.5, 0.5, 0]}>
      <boxGeometry args={[0.8, 0.8, 0.8]} />
      <meshStandardMaterial color="#00ff88" wireframe opacity={0.4} transparent />
    </mesh>
  )
}

// ------------------------------------------------------------------
// Camera moves are driven imperatively through a ref, NOT React state.
// Putting the view in state re-renders <Stage>, whose adjustCamera then
// snaps the camera back to its own framing — that was the blink.
// ------------------------------------------------------------------
function ViewController({ apiRef, controlsRef }) {
  const { camera } = useThree()
  const goal = useRef(null)

  useEffect(() => {
    apiRef.current = (dir) => {
      const c = controlsRef.current
      const t = c ? c.target : new THREE.Vector3(0, 0, 0)
      const dist = camera.position.distanceTo(t) || 3

      // looking straight down with up = +Y is degenerate, so tilt up for top view
      const isVertical = Math.abs(dir[1]) > 0.9
      camera.up.set(0, isVertical ? 0 : 1, isVertical ? -1 : 0)

      goal.current = new THREE.Vector3(
        t.x + dir[0] * dist,
        t.y + dir[1] * dist,
        t.z + dir[2] * dist,
      )
    }
  }, [camera, controlsRef, apiRef])

  useFrame(() => {
    if (!goal.current) return
    camera.position.lerp(goal.current, 0.18)
    const c = controlsRef.current
    if (c) {
      camera.lookAt(c.target)
      c.update()
    }
    if (camera.position.distanceTo(goal.current) < 0.01) goal.current = null
  })

  return null
}

// ------------------------------------------------------------------
// Single owner of scene.background.
// <color attach="background"> and <Environment background> both write it,
// and neither reliably restores the other's value on unmount — that's how
// a stale HDRI survives after switching back to a solid colour.
// ------------------------------------------------------------------
function BackgroundManager({ envBg, color }) {
  const { scene } = useThree()
  useEffect(() => {
    if (envBg) return                       // Environment owns it while on
    scene.background = color ? new THREE.Color(color) : null
  }, [scene, envBg, color])
  return null
}

function Capture({ onReady }) {
  const { gl, scene, camera } = useThree()
  useEffect(() => {
    onReady(() => {
      gl.render(scene, camera)                 // force a fresh frame first
      return gl.domElement.toDataURL('image/png')
    })
  }, [gl, scene, camera, onReady])
  return null
}

// ------------------------------------------------------------------
export default function ModelViewer({
  modelUrl,
  autoRotate: autoRotateInit = true,
  wireframe: wireframeInit = false,
  height = '400px',
  showControls = true,
  // Optional hooks for a parent that needs the mesh stats or a frame grab.
  // onStats fires once per loaded model; captureRef is filled with a
  // function returning a PNG data URL of the current view.
  onStats: onStatsProp,
  captureRef: captureRefProp,
}) {
  const [autoRotate, setAutoRotate] = useState(autoRotateInit)
  const [wireframe, setWireframe]   = useState(wireframeInit)
  const [envPreset, setEnvPreset]   = useState('studio')
  const [envBg, setEnvBg]           = useState(false)   // show the HDRI as backdrop
  const [envBlur, setEnvBlur]       = useState(false)   // soften it behind the model
  const [bg, setBg]                 = useState('#080d08')
  const [shadows, setShadows]       = useState(true)
  const [stats, setStats]           = useState(null)
  const [fileSize, setFileSize]     = useState(null)

  const controlsRef = useRef()
  const captureRef  = useRef(null)
  const viewApiRef  = useRef(null)
  const wrapRef     = useRef()

  // The parent's callbacks are held in refs so that onStats below keeps a
  // stable identity. If it changed on every render, the modelEl useMemo would
  // rebuild and <Stage> would refit the camera each time — the exact glitch
  // the memo was added to prevent.
  const onStatsPropRef = useRef(onStatsProp)
  useEffect(() => { onStatsPropRef.current = onStatsProp })

  const onStats = useCallback((s) => {
    setStats(s)
    onStatsPropRef.current?.(s)
  }, [])

  const onCaptureReady = useCallback((fn) => {
    captureRef.current = fn
    if (captureRefProp) captureRefProp.current = fn
  }, [captureRefProp])

  // Stable element identity — stops <Stage> refitting the camera on every
  // unrelated re-render (toolbar clicks, stats updates).
  const modelEl = useMemo(
    () => (modelUrl ? <Model url={modelUrl} wireframe={wireframe} onStats={onStats} /> : null),
    [modelUrl, wireframe, onStats],
  )

  useEffect(() => {
    if (!modelUrl) return
    let cancelled = false
    fetch(modelUrl)
      .then((r) => r.blob())
      .then((b) => { if (!cancelled) setFileSize((b.size / 1e6).toFixed(1)) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [modelUrl])

  function goToView(name) {
    // stop the turntable first, imperatively, so it doesn't fight the move
    if (controlsRef.current) controlsRef.current.autoRotate = false
    setAutoRotate(false)
    viewApiRef.current?.(VIEWS[name])
  }

  function snapshot() {
    if (!captureRef.current) return
    const a = document.createElement('a')
    a.href = captureRef.current()
    a.download = `draw2real_${Date.now()}.png`
    a.click()
  }

  function fullscreen() {
    const el = wrapRef.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen()
    else el.requestFullscreen?.()
  }

  const btn = (on) =>
    `px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-all flex items-center gap-1.5 ${
      on ? 'bg-[#00ff88]/15 text-[#00ff88] border border-[#00ff88]/30'
         : 'text-[#8aab8a] hover:text-[#c0f0c0] border border-transparent hover:border-[#1e3a1e]'
    }`

  return (
    <div className="w-full">
      <div ref={wrapRef} className="relative w-full bg-[#080d08]" style={{ height }}>
        <Canvas
          camera={{ position: [0, 0, 3], fov: 45 }}
          gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        >
          <ambientLight intensity={0.35} />
          <directionalLight position={[5, 5, 5]} intensity={0.6} />

          {/* lighting (and optionally the backdrop) comes from here, not from Stage.
              blur must be 0 to actually SEE the scene — anything above ~0.2
              smears the HDRI into a flat colour wash. */}
          <Environment
            preset={envPreset}
            background={envBg}
            blur={envBg && envBlur ? 0.25 : 0}
          />

          {/* must sit AFTER <Environment> so its effect runs last */}
          <BackgroundManager envBg={envBg} color={bg} />

          <Suspense fallback={<LoadingBox />}>
            {modelEl ? (
              <>
                <Stage environment={null} intensity={0.5} adjustCamera={1.5} shadows={false}>
                  {modelEl}
                </Stage>
                {shadows && (
                  <ContactShadows position={[0, -1, 0]} opacity={0.5}
                                  scale={10} blur={2.5} far={4} />
                )}
              </>
            ) : (
              <LoadingBox />
            )}
          </Suspense>

          <ViewController apiRef={viewApiRef} controlsRef={controlsRef} />
          <Capture onReady={onCaptureReady} />

          <OrbitControls
            ref={controlsRef}
            autoRotate={autoRotate}
            autoRotateSpeed={1.5}
            enablePan={false}
            enableZoom
            minDistance={1.5}
            maxDistance={6}
          />
        </Canvas>

        {/* Stats chip */}
        {stats && (
          <div className="absolute top-3 left-3 px-3 py-2 rounded-lg bg-[#080d08]/85 border border-[#1e3a1e] backdrop-blur-sm pointer-events-none">
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10px] font-mono">
              <span className="text-[#5a7a5a]">faces</span>
              <span className="text-[#00ff88]">{stats.faces.toLocaleString()}</span>
              <span className="text-[#5a7a5a]">verts</span>
              <span className="text-[#00ff88]">{stats.verts.toLocaleString()}</span>
              {stats.texSize && (<>
                <span className="text-[#5a7a5a]">texture</span>
                <span className="text-[#00ff88]">{stats.texSize}</span>
              </>)}
              {fileSize && (<>
                <span className="text-[#5a7a5a]">size</span>
                <span className="text-[#00ff88]">{fileSize} MB</span>
              </>)}
            </div>
          </div>
        )}
      </div>

      {/* Toolbar */}
      {showControls && (
        <div className="bg-[#080d08] border-t border-[#1e3a1e] px-3 py-2.5 space-y-2.5">

          {/* row 1 — toggles + actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => setAutoRotate(!autoRotate)} className={btn(autoRotate)}>
              {autoRotate ? <Pause className="w-3 h-3" /> : <RotateCw className="w-3 h-3" />}
              {autoRotate ? 'Stop' : 'Rotate'}
            </button>
            <button onClick={() => setWireframe(!wireframe)} className={btn(wireframe)}>
              <Grid3x3 className="w-3 h-3" /> Wireframe
            </button>
            <button onClick={() => setShadows(!shadows)} className={btn(shadows)}>
              Shadow
            </button>
            <button onClick={() => setEnvBg(!envBg)} className={btn(envBg)}>
              <ImageIcon className="w-3 h-3" /> Scene BG
            </button>
            {envBg && (
              <button onClick={() => setEnvBlur(!envBlur)} className={btn(envBlur)}>
                Blur
              </button>
            )}

            <div className="w-px h-4 bg-[#1e3a1e] mx-1" />

            <button onClick={snapshot} className={btn(false)}>
              <Camera className="w-3 h-3" /> Snapshot
            </button>
            <button onClick={fullscreen} className={btn(false)}>
              <Maximize2 className="w-3 h-3" /> Fullscreen
            </button>
          </div>

          {/* row 2 — camera views */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] text-[#5a7a5a] uppercase tracking-wider mr-1">View</span>
            {Object.keys(VIEWS).map((v) => (
              <button key={v} onClick={() => goToView(v)} className={btn(false)}>
                {v}
              </button>
            ))}
          </div>

          {/* row 3 — lighting + background */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-[#5a7a5a] uppercase tracking-wider">Scene</span>
              <select
                value={envPreset}
                onChange={(e) => setEnvPreset(e.target.value)}
                className="bg-[#111a11] border border-[#1e3a1e] rounded-md px-2 py-1 text-[11px] text-[#c0f0c0] focus:outline-none focus:border-[#00ff88]/40"
              >
                {ENV_PRESETS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>

            <div className={`flex items-center gap-1.5 transition-opacity ${envBg ? 'opacity-35 pointer-events-none' : ''}`}>
              <span className="text-[10px] text-[#5a7a5a] uppercase tracking-wider">BG</span>
              {BACKGROUNDS.map((b) => (
                <button
                  key={b.label}
                  onClick={() => setBg(b.value)}
                  title={b.label}
                  className={`w-5 h-5 rounded border transition-all ${
                    bg === b.value ? 'border-[#00ff88] scale-110' : 'border-[#1e3a1e]'
                  }`}
                  style={{
                    background: b.value ||
                      'repeating-conic-gradient(#555 0% 25%, #333 0% 50%) 50% / 8px 8px',
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
