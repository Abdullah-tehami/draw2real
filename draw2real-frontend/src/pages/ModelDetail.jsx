import { useParams, Link, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import ModelViewer from '../components/ModelViewer'
import { useAuth } from '../context/AuthContext'
import * as api from '../api/client'
import {
  ArrowLeft, Download, Share2, Eye, Calendar, Box, Heart,
  Loader2, AlertCircle, Trash2, Check,
} from 'lucide-react'

const MODE_LABEL = {
  image:  'Image → 3D',
  sketch: 'Sketch + Prompt',
  prompt: 'Prompt only',
}

const PIPELINE = {
  image:  'RMBG → TripoSG → Hunyuan3D-Paint',
  sketch: 'ControlNet+SD → RMBG → TripoSG → Hunyuan3D-Paint',
  prompt: 'SD → RMBG → TripoSG → Hunyuan3D-Paint',
}

export default function ModelDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [model, setModel]     = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')
  const [liking, setLiking]   = useState(false)
  const [copied, setCopied]   = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api.getModel(id)
      .then((m) => { if (!cancelled) { setModel(m); setError('') } })
      .catch((e) => { if (!cancelled) setError(e.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [id])

  async function handleLike() {
    if (!user) { navigate('/login'); return }
    setLiking(true)
    try {
      const r = await api.toggleLike(id)
      setModel((m) => ({ ...m, liked: r.liked, likes: r.likes }))
    } catch (e) {
      setError(e.message)
    }
    setLiking(false)
  }

  async function handleDelete() {
    if (!confirm('Delete this model permanently?')) return
    try {
      await api.deleteModel(id)
      navigate('/gallery')
    } catch (e) {
      setError(e.message)
    }
  }

  function handleShare() {
    navigator.clipboard?.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // ----------------------------------------------------------------
  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto px-6 py-20 pt-24 text-center">
        <Loader2 className="w-8 h-8 text-[#00ff88] animate-spin mx-auto mb-4" />
        <p className="text-sm text-[#5a7a5a]">Loading model…</p>
      </div>
    )
  }

  if (error || !model) {
    return (
      <div className="max-w-[1400px] mx-auto px-6 py-20 pt-24 text-center">
        <AlertCircle className="w-8 h-8 text-[#ff6b2b] mx-auto mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">
          {error || 'Model not found'}
        </h2>
        <p className="text-sm text-[#5a7a5a] mb-5">
          It may have been deleted, or the app backend isn’t running.
        </p>
        <Link to="/gallery" className="text-[#00ff88] hover:text-[#00cc6a] text-sm">
          ← Back to Gallery
        </Link>
      </div>
    )
  }

  const glbUrl = api.fileUrl(model.glb_url)
  const isOwner = user && user.id === model.author_id
  const created = new Date(model.created_at).toLocaleDateString('en-GB', {
    year: 'numeric', month: 'short', day: 'numeric',
  })

  return (
    <div className="page-enter max-w-[1400px] mx-auto px-6 py-8 pt-24">
      <Link
        to="/gallery"
        className="inline-flex items-center gap-1.5 text-sm text-[#5a7a5a] hover:text-[#00ff88] mb-6 transition-all"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Gallery
      </Link>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* viewer — ModelViewer carries its own toolbar, no overlay buttons here */}
        <div className="lg:col-span-2 space-y-3">
          <div className="rounded-xl overflow-hidden border border-[#1e3a1e] glow-green">
            <ModelViewer modelUrl={glbUrl} height="550px" autoRotate />
          </div>
        </div>

        {/* sidebar */}
        <div className="space-y-5">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/20">
                {model.category}
              </span>
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[#1e3a1e]/40 text-[#8aab8a] border border-[#1e3a1e]">
                {MODE_LABEL[model.mode] || model.mode}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-white mt-3 mb-2">{model.name}</h1>

            {model.description && (
              <p className="text-sm text-[#8aab8a] leading-relaxed">{model.description}</p>
            )}

            <p className="text-xs text-[#5a7a5a] mt-2">
              by <span className="text-[#00e5c3]">{model.author}</span>
            </p>
          </div>

          {/* stats — all read from the database, so they agree with the
              overlay inside the viewer rather than contradicting it */}
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { icon: Eye, label: 'Views', value: model.views.toLocaleString() },
              { icon: Heart, label: 'Likes', value: model.likes.toLocaleString() },
              { icon: Box, label: 'Faces', value: model.faces.toLocaleString() },
              { icon: Calendar, label: 'Created', value: created },
            ].map((s, i) => (
              <div key={i} className="p-3 rounded-lg bg-[#080d08] border border-[#1e3a1e]">
                <div className="flex items-center gap-1.5 text-[#5a7a5a] mb-1">
                  <s.icon className="w-3 h-3" />
                  <span className="text-[11px]">{s.label}</span>
                </div>
                <p className="text-sm font-semibold text-[#e8f5e8]">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2.5">
            <a
              href={glbUrl}
              download={`${model.name.replace(/\s+/g, '_')}.glb`}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#00cc6a] to-[#00aa55] hover:from-[#00ff88] hover:to-[#00cc6a] text-[#050a05] text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-[#00ff88]/20 transition-all"
            >
              <Download className="w-4 h-4" />
              Download GLB
              <span className="font-mono text-xs opacity-70">
                {(model.file_size / 1e6).toFixed(1)} MB
              </span>
            </a>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleLike}
                disabled={liking}
                className={`py-2.5 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition-all ${
                  model.liked
                    ? 'border-[#ff6b2b]/30 bg-[#ff6b2b]/10 text-[#ff6b2b]'
                    : 'border-[#1e3a1e] text-[#8aab8a] hover:border-[#2a5a2a]'
                }`}
              >
                {liking
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Heart className={`w-4 h-4 ${model.liked ? 'fill-[#ff6b2b]' : ''}`} />}
                {model.liked ? 'Liked' : 'Like'}
              </button>

              <button
                onClick={handleShare}
                className="py-2.5 rounded-xl border border-[#1e3a1e] text-[#8aab8a] text-sm font-medium flex items-center justify-center gap-2 hover:border-[#2a5a2a] transition-all"
              >
                {copied
                  ? <><Check className="w-4 h-4 text-[#00ff88]" /> Copied</>
                  : <><Share2 className="w-4 h-4" /> Share</>}
              </button>
            </div>

            {isOwner && (
              <button
                onClick={handleDelete}
                className="w-full py-2.5 rounded-xl border border-[#ff6b2b]/20 text-[#ff6b2b]/70 text-sm font-medium flex items-center justify-center gap-2 hover:border-[#ff6b2b]/40 hover:text-[#ff6b2b] transition-all"
              >
                <Trash2 className="w-4 h-4" /> Delete model
              </button>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[#080d08] border border-[#1e3a1e]">
            <h3 className="text-xs font-bold text-[#8aab8a] mb-3 uppercase tracking-wider font-display">
              Technical Details
            </h3>
            <div className="space-y-2 text-sm">
              {[
                ['Format', 'GLB (glTF binary)'],
                ['Pipeline', PIPELINE[model.mode] || '—'],
                ['Mesh', `${model.faces.toLocaleString()} faces · ${model.verts.toLocaleString()} verts`],
                ['Texture', model.texture_size || '—'],
                ['File size', `${(model.file_size / 1e6).toFixed(1)} MB`],
                ['Compatible', 'Unity, Unreal, Blender'],
              ].map(([k, v], i) => (
                <div key={i} className="flex justify-between gap-4">
                  <span className="text-[#5a7a5a] whitespace-nowrap">{k}</span>
                  <span className="text-[#c0f0c0] text-right">{v}</span>
                </div>
              ))}
            </div>
          </div>

          {model.prompt && (
            <div className="p-4 rounded-xl bg-[#080d08] border border-[#1e3a1e]">
              <h3 className="text-xs font-bold text-[#8aab8a] mb-2 uppercase tracking-wider font-display">
                Prompt Used
              </h3>
              <p className="text-xs text-[#8aab8a] leading-relaxed font-mono">
                {model.prompt}
              </p>
            </div>
          )}

          {model.source_url && (
            <div className="p-4 rounded-xl bg-[#080d08] border border-[#1e3a1e]">
              <h3 className="text-xs font-bold text-[#8aab8a] mb-3 uppercase tracking-wider font-display">
                Source Input
              </h3>
              <img
                src={api.fileUrl(model.source_url)}
                alt="Source input"
                className="w-full rounded-lg border border-[#1e3a1e]"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
