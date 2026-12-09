import { useState, useRef, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Upload, Wand2, Loader2, Check, ChevronRight, AlertCircle,
  Download, Save, LogIn, Library,
} from 'lucide-react'
import { API_URL } from '../config'
import ModelViewer from './ModelViewer'
import { useAuth } from '../context/AuthContext'
import * as api from '../api/client'

// ngrok free shows an interstitial unless this header is present
const NGROK = { 'ngrok-skip-browser-warning': 'true' }

// must match CATEGORIES in the backend — anything else is coerced to Objects
const CATEGORIES = ['Characters', 'Animals', 'Weapons', 'Objects']

// Each mode shows a different set of pipeline steps.
const STEPS = {
  image: [
    'Removing background & reconstructing geometry...',
    'Painting texture (Hunyuan3D)...',
    'Finalizing model...',
  ],
  sketch: [
    'Generating 2D candidates (ControlNet + SD)...',
    'Waiting for your selection...',
    'Reconstructing geometry (TripoSG)...',
    'Painting texture (Hunyuan3D)...',
    'Finalizing model...',
  ],
  prompt: [
    'Generating 2D candidates (Stable Diffusion)...',
    'Waiting for your selection...',
    'Reconstructing geometry (TripoSG)...',
    'Painting texture (Hunyuan3D)...',
    'Finalizing model...',
  ],
}

// backend stage name -> step index, per mode
const STAGE_INDEX = {
  image:  { queued: 0, generating_geometry: 0, optimising_mesh: 0, painting_texture: 1, done: 2 },
  sketch: { queued: 2, generating_geometry: 2, optimising_mesh: 2, painting_texture: 3, done: 4 },
  prompt: { queued: 2, generating_geometry: 2, optimising_mesh: 2, painting_texture: 3, done: 4 },
}

const MAX_POLLS = 300        // 300 x 2s = 10 minutes
const POLL_MS   = 2000

export default function UploadSection({ mode = 'image' }) {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [file, setFile]       = useState(null)
  const [preview, setPreview] = useState(null)
  const [prompt, setPrompt]   = useState('')

  const [generating, setGenerating] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1)
  const [elapsed, setElapsed] = useState(0)

  const [candidates, setCandidates] = useState([])
  const [selectedCandidate, setSelectedCandidate] = useState(null)
  const [jobId, setJobId] = useState(null)

  const [modelUrl, setModelUrl] = useState(null)
  const [modelBlobUrl, setModelBlobUrl] = useState(null)
  const [error, setError] = useState('')

  const [guidanceScale, setGuidanceScale] = useState(7.5)
  const [controlnetScale, setControlnetScale] = useState(0.95)
  const [steps, setSteps] = useState(30)
  
  // ---- save to library -------------------------------------------
  const [modelStats, setModelStats]   = useState(null)
  const [saveName, setSaveName]       = useState('')
  const [saveCategory, setSaveCategory] = useState('Objects')
  const [saveDesc, setSaveDesc]       = useState('')
  const [saving, setSaving]           = useState(false)
  const [saveError, setSaveError]     = useState('')
  const [savedModel, setSavedModel]   = useState(null)

  const fileRef    = useRef()
  const captureRef = useRef(null)      // ModelViewer fills this with a frame grabber

  const needsFile   = mode === 'image' || mode === 'sketch'
  const needsPrompt = mode === 'sketch' || mode === 'prompt'

  // stable identity — an inline arrow here would make ModelViewer refit its
  // camera on every render of this component
  const handleStats = useCallback((s) => setModelStats(s), [])

  // Switching mode resets everything — the flows aren't interchangeable
  useEffect(() => { resetAll() }, [mode])

  function resetSave() {
    setModelStats(null); setSaveName(''); setSaveCategory('Objects')
    setSaveDesc(''); setSaveError(''); setSavedModel(null); setSaving(false)
    captureRef.current = null
  }

  function resetAll() {
    setFile(null); setPreview(null); setPrompt('')
    setCandidates([]); setSelectedCandidate(null); setJobId(null)
    setModelUrl(null)
    if (modelBlobUrl) URL.revokeObjectURL(modelBlobUrl)
    setModelBlobUrl(null)
    setError(''); setCurrentStep(-1); setElapsed(0); setGenerating(false)
    resetSave()
  }

  function takeFile(f) {
    if (!f) return
    setFile(f)
    const reader = new FileReader()
    reader.onload = (ev) => setPreview(ev.target.result)
    reader.readAsDataURL(f)
    setCandidates([]); setSelectedCandidate(null); setModelUrl(null)
    if (modelBlobUrl) URL.revokeObjectURL(modelBlobUrl)
    setModelBlobUrl(null)
    setError(''); resetSave()
  }

  const handleFile = (e) => takeFile(e.target.files?.[0])
  const handleDrop = (e) => { e.preventDefault(); takeFile(e.dataTransfer.files?.[0]) }

  // ============================================================
  // Shared: poll /api/status until done or failed
  // ============================================================
  function pollJob(id) {
    const t0 = Date.now()
    let polls = 0
    return new Promise((resolve, reject) => {
      const timer = setInterval(async () => {
        polls += 1
        setElapsed(Math.round((Date.now() - t0) / 1000))

        if (polls > MAX_POLLS) {
          clearInterval(timer)
          reject(new Error('Timed out after 10 minutes. Check the backend log.'))
          return
        }
        try {
          const r = await fetch(`${API_URL}/api/status/${id}`, { headers: NGROK })
          const s = await r.json()

          const idx = STAGE_INDEX[mode]?.[s.stage]
          if (idx !== undefined) setCurrentStep(idx)

          if (s.stage === 'done') {
            clearInterval(timer)
            resolve(`${API_URL}${s.model_url}`)
          } else if (s.stage === 'failed') {
            clearInterval(timer)
            reject(new Error(s.error || 'Generation failed'))
          }
        } catch (e) {
          console.warn('poll failed, retrying', e)   // transient blip, keep going
        }
      }, POLL_MS)
    })
  }

  async function loadModel(url) {
    setModelUrl(url)
    // give the save form a sensible starting name rather than an empty box
    setSaveName(suggestName())
    try {
      const res = await fetch(url, { headers: NGROK })
      const blob = await res.blob()
      setModelBlobUrl(URL.createObjectURL(blob))
    } catch (e) {
      console.log('Could not load preview:', e)
    }
  }

  function suggestName() {
    if (file?.name) {
      return file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60)
    }
    if (prompt.trim()) {
      return prompt.trim().split(/\s+/).slice(0, 5).join(' ').slice(0, 60)
    }
    return ''
  }

  // ============================================================
  // MODE: image  — one call, then poll. No prompt, no candidates.
  // ============================================================
  async function runImageMode() {
    setGenerating(true); setError(''); setCurrentStep(0); setElapsed(0); resetSave()
    try {
      const fd = new FormData()
      fd.append('image', file)
      fd.append('face_count', 30000)
      

      const res = await fetch(`${API_URL}/api/generate-from-image`, {
        method: 'POST', body: fd, headers: NGROK,
      })
      const start = await res.json()
      if (!start.success) throw new Error(start.error || 'Could not start job')

      setJobId(start.job_id)
      const url = await pollJob(start.job_id)
      setCurrentStep(2)
      await loadModel(url)
    } catch (e) {
      setError(e.message)
    }
    setGenerating(false)
  }

  // ============================================================
  // MODES: sketch / prompt — candidates first, user picks, then 3D
  // ============================================================
  async function runCandidates() {
    setGenerating(true); setError(''); setCandidates([]); setModelUrl(null)
    setCurrentStep(0); resetSave()
    try {
      const fd = new FormData()
      fd.append('prompt', prompt)
      if (mode === 'sketch' && file) fd.append('sketch', file)
      fd.append('num_images', 3)
      fd.append('guidance_scale', guidanceScale)
      fd.append('controlnet_scale', controlnetScale)
      fd.append('steps', steps)

      const controller = new AbortController()
      const tid = setTimeout(() => controller.abort(), 300000)

      const res = await fetch(`${API_URL}/api/generate-images`, {
        method: 'POST', body: fd, signal: controller.signal, headers: NGROK,
      })
      clearTimeout(tid)
      const data = await res.json()

      if (data.success) {
        setCandidates(data.candidates)
        setJobId(data.job_id)
        setCurrentStep(1)
      } else {
        setError(data.error || 'Generation failed')
      }
    } catch (e) {
      setError(e.name === 'AbortError'
        ? 'Image generation timed out.'
        : `Cannot reach backend. Is the Kaggle server running? ${e.message}`)
    }
    setGenerating(false)
  }

  async function runThreeD() {
    if (selectedCandidate === null || !jobId) return
    setGenerating(true); setError(''); setCurrentStep(2); setElapsed(0); resetSave()
    try {
      const fd = new FormData()
      fd.append('job_id', jobId)
      fd.append('candidate_index', selectedCandidate + 1)   // backend is 1-based
      fd.append('face_count', 30000)
      
      const res = await fetch(`${API_URL}/api/generate-3d`, {
        method: 'POST', body: fd, headers: NGROK,
      })
      const start = await res.json()
      if (!start.success) throw new Error(start.error || 'Could not start 3D job')

      const url = await pollJob(jobId)
      setCurrentStep(4)
      await loadModel(url)
    } catch (e) {
      setError(e.message)
    }
    setGenerating(false)
  }

  // ============================================================
  // Save to library
  // ============================================================

  /** The uploaded file if there is one, otherwise the chosen candidate.
   *  This is what the detail page shows as "Source Input". */
  async function getSourceBlob() {
    if (file) return file
    const src = candidates[selectedCandidate]
    if (!src) return null
    try {
      // a data: URL needs no headers; an ngrok URL does
      const res = await fetch(src, src.startsWith('data:') ? undefined : { headers: NGROK })
      return await res.blob()
    } catch {
      return null
    }
  }

  async function handleSave() {
    if (!user) { navigate('/login'); return }
    if (!saveName.trim()) { setSaveError('Give your model a name first'); return }
    if (!jobId) { setSaveError('Lost the job reference — regenerate and try again'); return }

    setSaving(true); setSaveError('')
    try {
      // snapshot of the current view, used as the gallery thumbnail.
      // Non-fatal: ModelCard falls back to a category icon without one.
      let thumbnailBlob = null
      try {
        if (captureRef.current) {
          const dataUrl = captureRef.current()
          thumbnailBlob = await (await fetch(dataUrl)).blob()
        }
      } catch (e) {
        console.warn('Could not capture a thumbnail', e)
      }

      const sourceImageBlob = await getSourceBlob()

      const saved = await api.importModel({
        jobId,
        name: saveName.trim(),
        category: saveCategory,
        description: saveDesc.trim(),
        mode,
        prompt: needsPrompt ? prompt.trim() : '',
        faces: modelStats?.faces || 0,
        verts: modelStats?.verts || 0,
        textureSize: modelStats?.texSize || '',
        thumbnailBlob,
        sourceImageBlob,
      })
      setSavedModel(saved)
    } catch (e) {
      setSaveError(
        e instanceof TypeError
          ? 'Cannot reach the app backend. Is it running on port 8001?'
          : e.message
      )
    }
    setSaving(false)
  }

  // ------------------------------------------------------------
  const canStart =
    (!needsFile   || file) &&
    (!needsPrompt || prompt.trim()) &&
    !generating

  const startLabel = mode === 'image' ? 'Reconstruct 3D Model' : 'Generate Candidates'
  const pipelineSteps = STEPS[mode]

  return (
    <div className="space-y-6">

      {/* Upload — hidden in prompt-only mode */}
      {needsFile && (
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => !generating && fileRef.current?.click()}
          className={`relative border border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
            preview
              ? 'border-[#00ff88]/30 bg-[#00ff88]/[0.03]'
              : 'border-[#1e3a1e] hover:border-[#00ff88]/20 hover:bg-[#00ff88]/[0.02]'
          }`}
        >
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
          {preview ? (
            <div className="space-y-3">
              <img src={preview} alt="Input" className="max-h-56 mx-auto rounded-lg border border-[#1e3a1e]" />
              <p className="text-xs text-[#5a7a5a]">Click to change</p>
            </div>
          ) : (
            <div className="space-y-3 py-4">
              <div className="w-14 h-14 mx-auto rounded-xl bg-[#111a11] border border-[#1e3a1e] flex items-center justify-center">
                <Upload className="w-6 h-6 text-[#5a7a5a]" />
              </div>
              <p className="text-base font-medium text-[#8aab8a]">
                {mode === 'image'
                  ? 'Drop a coloured image here or click to upload'
                  : 'Drop your sketch here or click to upload'}
              </p>
              <p className="text-xs text-[#5a7a5a]">
                {mode === 'image'
                  ? 'PNG, JPG, WEBP — clear subject on a plain background works best'
                  : 'PNG, JPG, WEBP — clean line art works best'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Prompt — hidden in image mode */}
      {needsPrompt && (
        <div>
          <label className="block text-sm font-semibold text-[#8aab8a] mb-3">
            {mode === 'sketch' ? 'Describe your sketch' : 'Describe what you want'}
          </label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. 3D render, a red vintage sports car, single object, centered, clean flat colors"
            rows={3}
            className="w-full px-6 py-4 rounded-xl bg-[#080d08] border border-[#1e3a1e] text-base text-[#e8f5e8] placeholder-[#3a5a3a] focus:outline-none focus:border-[#00ff88]/40 resize-none transition-all"
          />
          <p className="text-xs text-[#5a7a5a] mt-2">
            Tip: put the style first — &quot;3D render, clean flat colors&quot; works better at the start than the end.
          </p>
        </div>
      )}
      
      {/* Generation parameters — only relevant when SD runs */}
      {mode !== 'image' && (
        <div className="p-4 rounded-xl bg-[#080d08] border border-[#1e3a1e] space-y-4">
          <p className="text-sm font-semibold text-[#8aab8a]">Generation Parameters</p>
          <div className={`grid gap-4 ${mode === 'sketch' ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <div>
              <label className="block text-xs text-[#5a7a5a] mb-1">Guidance Scale</label>
              <input type="range" min="1" max="20" step="0.5" value={guidanceScale}
                     onChange={(e) => setGuidanceScale(parseFloat(e.target.value))}
                     className="w-full accent-[#00ff88]" />
              <span className="text-xs text-[#00ff88] font-mono">{guidanceScale}</span>
            </div>
            {mode === 'sketch' && (
              <div>
                <label className="block text-xs text-[#5a7a5a] mb-1">ControlNet Scale</label>
                <input type="range" min="0.1" max="1.0" step="0.05" value={controlnetScale}
                       onChange={(e) => setControlnetScale(parseFloat(e.target.value))}
                       className="w-full accent-[#00ff88]" />
                <span className="text-xs text-[#00ff88] font-mono">{controlnetScale}</span>
              </div>
            )}
            <div>
              <label className="block text-xs text-[#5a7a5a] mb-1">Inference Steps</label>
              <input type="range" min="10" max="50" step="5" value={steps}
                     onChange={(e) => setSteps(parseInt(e.target.value))}
                     className="w-full accent-[#00ff88]" />
              <span className="text-xs text-[#00ff88] font-mono">{steps}</span>
            </div>
          </div>
        </div>
      )}

      {/* Start button */}
      <button
        onClick={mode === 'image' ? runImageMode : runCandidates}
        disabled={!canStart}
        className={`w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2.5 transition-all ${
          !canStart
            ? 'bg-[#1e3a1e] text-[#5a7a5a] cursor-not-allowed'
            : 'bg-gradient-to-r from-[#00cc6a] to-[#00aa55] hover:from-[#00ff88] hover:to-[#00cc6a] text-[#050a05] shadow-lg shadow-[#00ff88]/20 hover:shadow-[#00ff88]/40'
        }`}
      >
        {generating
          ? <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
          : <><Wand2 className="w-4 h-4" /> {startLabel}</>}
      </button>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-xl bg-[#ff6b2b]/10 border border-[#ff6b2b]/20 text-[#ff6b2b] text-sm flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Pipeline progress */}
      {generating && currentStep >= 0 && (
        <div className="p-4 rounded-xl bg-[#080d08] border border-[#1e3a1e] space-y-2.5">
          {pipelineSteps.map((s, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                i < currentStep ? 'bg-[#00ff88]/20 text-[#00ff88]' :
                i === currentStep ? 'bg-[#ff6b2b]/20 text-[#ff6b2b]' :
                'bg-[#1e3a1e] text-[#5a7a5a]'
              }`}>
                {i < currentStep ? <Check className="w-3 h-3" /> :
                 i === currentStep ? <Loader2 className="w-3 h-3 animate-spin" /> :
                 <span>{i + 1}</span>}
              </div>
              <span className={`text-sm ${
                i < currentStep ? 'text-[#00ff88]' :
                i === currentStep ? 'text-[#ff6b2b]' :
                'text-[#5a7a5a]'
              }`}>{s}</span>
            </div>
          ))}

          {elapsed > 0 && (
            <div className="pt-2 border-t border-[#1e3a1e] flex items-center justify-between">
              <span className="text-xs text-[#5a7a5a]">
                Texturing takes several minutes. Keep this tab open.
              </span>
              <span className="text-xs text-[#00ff88] font-mono">{elapsed}s</span>
            </div>
          )}
        </div>
      )}

      {/* Candidate selection — sketch and prompt modes only */}
      {candidates.length > 0 && !modelUrl && (
        <div className="p-5 rounded-xl bg-[#080d08] border border-[#1e3a1e] space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-white">Select the best generated image</h4>
            <p className="text-xs text-[#5a7a5a] mt-1">This becomes the reference for geometry and texture</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {candidates.map((src, i) => (
              <button
                key={i}
                onClick={() => setSelectedCandidate(i)}
                className={`relative rounded-lg overflow-hidden border-2 transition-all ${
                  selectedCandidate === i
                    ? 'border-[#00ff88] shadow-lg shadow-[#00ff88]/20'
                    : 'border-[#1e3a1e] hover:border-[#2a5a2a]'
                }`}
              >
                <img src={src} alt={`Candidate ${i + 1}`} className="w-full aspect-square object-cover" />
                {selectedCandidate === i && (
                  <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#00ff88] flex items-center justify-center">
                    <Check className="w-3 h-3 text-[#050a05]" />
                  </div>
                )}
              </button>
            ))}
          </div>
          <button
            onClick={runThreeD}
            disabled={selectedCandidate === null || generating}
            className={`w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
              selectedCandidate === null || generating
                ? 'bg-[#1e3a1e] text-[#5a7a5a] cursor-not-allowed'
                : 'bg-gradient-to-r from-[#ff6b2b] to-[#e55a1f] text-white hover:from-[#ff8f5a] hover:to-[#ff6b2b]'
            }`}
          >
            {generating
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating 3D...</>
              : <>Continue to 3D Reconstruction <ChevronRight className="w-4 h-4" /></>}
          </button>
        </div>
      )}

      {/* Result */}
      {modelUrl && (
        <div className="space-y-4">
          <div className="rounded-xl overflow-hidden border border-[#00ff88]/30 glow-green">
            <div className="bg-[#080d08] p-3 border-b border-[#1e3a1e] flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#00ff88]">3D Model Preview</h4>
              <p className="text-xs text-[#5a7a5a]">Drag to rotate · Scroll to zoom</p>
            </div>
            {modelBlobUrl ? (
              <ModelViewer
                modelUrl={modelBlobUrl}
                height="500px"
                autoRotate={true}
                onStats={handleStats}
                captureRef={captureRef}
              />
            ) : (
              <div className="h-[500px] bg-[#080d08] flex items-center justify-center">
                <div className="text-center">
                  <Loader2 className="w-8 h-8 text-[#00ff88] animate-spin mx-auto mb-3" />
                  <p className="text-sm text-[#5a7a5a]">Loading 3D preview...</p>
                </div>
              </div>
            )}
          </div>

          <div className="p-5 rounded-xl bg-[#00ff88]/[0.05] border border-[#00ff88]/30 space-y-4 text-center">
            <div>
              <h4 className="text-lg font-bold text-[#00ff88]">3D Model Generated!</h4>
              <p className="text-sm text-[#8aab8a] mt-1">
                Textured, game-ready GLB
                {modelStats && (
                  <span className="text-[#5a7a5a]">
                    {' '}· {modelStats.faces.toLocaleString()} faces
                    {modelStats.texSize && ` · ${modelStats.texSize}`}
                  </span>
                )}
              </p>
            </div>
            <a
              href={modelUrl}
              download
              className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-[#00cc6a] to-[#00aa55] text-[#050a05] font-bold shadow-lg shadow-[#00ff88]/20 hover:shadow-[#00ff88]/40 transition-all"
            >
              <Download className="w-5 h-5" />
              Download GLB Model
            </a>
            <p className="text-xs text-[#5a7a5a]">Compatible with Blender, Unity, Unreal Engine</p>
          </div>

          {/* ---------------- Save to library ---------------- */}
          {savedModel ? (
            <div className="p-5 rounded-xl bg-[#080d08] border border-[#00ff88]/30 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-full bg-[#00ff88]/15 flex items-center justify-center">
                <Check className="w-6 h-6 text-[#00ff88]" />
              </div>
              <div>
                <h4 className="text-base font-bold text-[#00ff88]">
                  Saved to your library
                </h4>
                <p className="text-sm text-[#8aab8a] mt-1">
                  &ldquo;{savedModel.name}&rdquo; in {savedModel.category}
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <Link
                  to={`/model/${savedModel.id}`}
                  className="px-5 py-2.5 rounded-lg bg-[#00ff88]/10 border border-[#00ff88]/30 text-[#00ff88] text-sm font-semibold hover:bg-[#00ff88]/20 transition-all"
                >
                  View model page
                </Link>
                <Link
                  to="/gallery"
                  className="px-5 py-2.5 rounded-lg border border-[#1e3a1e] text-[#8aab8a] text-sm font-semibold hover:border-[#2a5a2a] hover:text-[#c0f0c0] transition-all flex items-center gap-2"
                >
                  <Library className="w-4 h-4" /> Explore Library
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-[#080d08] border border-[#1e3a1e] space-y-4">
              <div className="flex items-start gap-3">
                <Save className="w-5 h-5 text-[#8aab8a] mt-0.5 shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-white">Save to Library</h4>
                  <p className="text-xs text-[#5a7a5a] mt-1">
                    Keeps it permanently and lists it in Explore. The current
                    camera view becomes the thumbnail — rotate it first if you
                    want a different angle.
                  </p>
                </div>
              </div>

              {!user ? (
                <button
                  onClick={() => navigate('/login')}
                  className="w-full py-3 rounded-xl border border-[#1e3a1e] text-[#8aab8a] text-sm font-bold flex items-center justify-center gap-2 hover:border-[#2a5a2a] hover:text-[#c0f0c0] transition-all"
                >
                  <LogIn className="w-4 h-4" /> Sign in to save
                </button>
              ) : (
                <>
                  <div className="grid sm:grid-cols-[1fr_auto] gap-3">
                    <div>
                      <label className="block text-xs text-[#5a7a5a] mb-1.5">Name</label>
                      <input
                        type="text"
                        value={saveName}
                        onChange={(e) => { setSaveName(e.target.value); setSaveError('') }}
                        maxLength={80}
                        placeholder="Give it a name"
                        className="w-full px-4 py-2.5 rounded-lg bg-[#050a05] border border-[#1e3a1e] text-sm text-[#e8f5e8] placeholder-[#3a5a3a] focus:outline-none focus:border-[#00ff88]/40 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#5a7a5a] mb-1.5">Category</label>
                      <select
                        value={saveCategory}
                        onChange={(e) => setSaveCategory(e.target.value)}
                        className="w-full sm:w-40 px-4 py-2.5 rounded-lg bg-[#050a05] border border-[#1e3a1e] text-sm text-[#e8f5e8] focus:outline-none focus:border-[#00ff88]/40 transition-all cursor-pointer"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-[#5a7a5a] mb-1.5">
                      Description <span className="opacity-60">(optional)</span>
                    </label>
                    <input
                      type="text"
                      value={saveDesc}
                      onChange={(e) => setSaveDesc(e.target.value)}
                      maxLength={200}
                      placeholder="One line about this model — also searchable"
                      className="w-full px-4 py-2.5 rounded-lg bg-[#050a05] border border-[#1e3a1e] text-sm text-[#e8f5e8] placeholder-[#3a5a3a] focus:outline-none focus:border-[#00ff88]/40 transition-all"
                    />
                  </div>

                  {saveError && (
                    <div className="p-3 rounded-lg bg-[#ff6b2b]/10 border border-[#ff6b2b]/20 text-[#ff6b2b] text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{saveError}</span>
                    </div>
                  )}

                  <button
                    onClick={handleSave}
                    disabled={saving || !saveName.trim()}
                    className={`w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                      saving || !saveName.trim()
                        ? 'bg-[#1e3a1e] text-[#5a7a5a] cursor-not-allowed'
                        : 'bg-gradient-to-r from-[#00cc6a] to-[#00aa55] hover:from-[#00ff88] hover:to-[#00cc6a] text-[#050a05] shadow-lg shadow-[#00ff88]/20'
                    }`}
                  >
                    {saving
                      ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>
                      : <><Save className="w-4 h-4" /> Save to Library</>}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
