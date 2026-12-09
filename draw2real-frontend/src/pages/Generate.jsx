import { useState } from 'react'
import { Image as ImageIcon, PenTool, Type, Info } from 'lucide-react'
import UploadSection from '../components/UploadSection'
import GenerationSettings from '../components/GenerationSettings'

// Three input modes. Each runs a different subset of the pipeline.
const MODES = {
  image: {
    label: 'Image → 3D',
    icon: ImageIcon,
    blurb: 'Upload a coloured image. No prompt needed — the model is reconstructed directly from your image, so colours and proportions match the input.',
    stages: [
      { label: 'BG Removal', tech: 'RMBG-1.4', color: '#00e5c3' },
      { label: '3D Recon', tech: 'TripoSG 1.5B', color: '#b44aff' },
      { label: 'Texturing', tech: 'Hunyuan3D-2', color: '#00ff88' },
    ],
  },
  sketch: {
    label: 'Sketch + Prompt',
    icon: PenTool,
    blurb: 'Upload a line sketch and describe it. A sketch carries no colour information, so the prompt supplies it — expect creative interpretation rather than exact reproduction.',
    stages: [
      { label: 'Preprocessing', tech: 'OpenCV', color: '#00ff88' },
      { label: 'Image Gen', tech: 'ControlNet+SD', color: '#ff6b2b' },
      { label: 'BG Removal', tech: 'RMBG-1.4', color: '#00e5c3' },
      { label: '3D Recon', tech: 'TripoSG 1.5B', color: '#b44aff' },
      { label: 'Texturing', tech: 'Hunyuan3D-2', color: '#00ff88' },
    ],
  },
  prompt: {
    label: 'Prompt Only',
    icon: Type,
    blurb: 'Describe what you want with no reference image. Pure text-to-3D — the whole object is generated.',
    stages: [
      { label: 'Image Gen', tech: 'Stable Diffusion', color: '#ff6b2b' },
      { label: 'BG Removal', tech: 'RMBG-1.4', color: '#00e5c3' },
      { label: '3D Recon', tech: 'TripoSG 1.5B', color: '#b44aff' },
      { label: 'Texturing', tech: 'Hunyuan3D-2', color: '#00ff88' },
    ],
  },
}

export default function Generate() {
  const [mode, setMode] = useState('image')
  const active = MODES[mode]

  return (
    <div className="page-enter max-w-5xl mx-auto px-6 py-12 pt-24">
      {/* Header */}
      <div className="text-center mb-10">
        <p className="text-xs font-bold text-[#00ff88] uppercase tracking-[0.2em] mb-3 font-display">AI Generation</p>
        <h1 className="text-3xl lg:text-4xl font-bold text-white mb-3">
          Create Your <span className="text-[#ff6b2b]">3D</span> Model
        </h1>
        <p className="text-sm text-[#8aab8a] max-w-lg mx-auto">
          Three ways in: an image, a sketch with a description, or just a description.
        </p>
      </div>

      {/* Main Layout Grid */}
      <div className="flex flex-col lg:flex-row gap-8 items-start">

        {/* Left Column: Generation Parameters */}
        <div className="w-full lg:w-1/3 lg:sticky lg:top-24">
          <GenerationSettings />
        </div>

        {/* Right Column: Upload & Pipeline Area */}
        <div className="w-full lg:w-2/3 flex flex-col gap-6">

          {/* Mode Toggle */}
          <div className="flex justify-center lg:justify-start">
            <div className="inline-flex rounded-lg bg-[#111a11] border border-[#1e3a1e] p-1">
              {Object.entries(MODES).map(([key, m]) => {
                const Icon = m.icon
                return (
                  <button
                    key={key}
                    onClick={() => setMode(key)}
                    className={`px-4 py-2 rounded-md text-sm font-medium flex items-center gap-2 transition-all ${
                      mode === key
                        ? 'bg-gradient-to-r from-[#00cc6a] to-[#00aa55] text-[#050a05] font-bold shadow-lg shadow-[#00ff88]/20'
                        : 'text-[#8aab8a] hover:text-[#c0f0c0]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {m.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Mode explainer */}
          <div className="px-4 py-3 rounded-xl bg-[#080d08] border border-[#1e3a1e]">
            <p className="text-xs text-[#8aab8a] leading-relaxed">{active.blurb}</p>
          </div>

          {/* Upload Area — the mode prop drives which inputs are shown */}
          <div className="rounded-2xl bg-[#111a11] border border-[#1e3a1e] p-6 sm:p-8 glow-green w-full">
            <UploadSection mode={mode} />
          </div>

          {/* Pipeline Info — stages change with the mode */}
          <div className="p-4 rounded-xl bg-[#080d08] border border-[#1e3a1e] w-full">
            <div className="flex items-center gap-2 mb-3">
              <Info className="w-3.5 h-3.5 text-[#5a7a5a]" />
              <span className="text-xs font-medium text-[#8aab8a]">
                Pipeline — {active.label} ({active.stages.length} stages)
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {active.stages.map((s, i) => (
                <div key={i} className="p-3 rounded-lg bg-[#111a11] border border-[#1e3a1e] text-center">
                  <p className="text-[11px] text-[#5a7a5a] mb-0.5">{s.label}</p>
                  <p className="text-xs font-bold truncate" style={{ color: s.color }} title={s.tech}>{s.tech}</p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
