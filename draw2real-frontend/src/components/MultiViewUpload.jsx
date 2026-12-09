import { useState, useRef } from 'react'
import { Upload, RotateCcw, X } from 'lucide-react'

const VIEWS = [
  { key: 'front', label: 'Front', angle: '0°', required: true },
  { key: 'left', label: 'Left Side', angle: '90°' },
  { key: 'back', label: 'Back', angle: '180°' },
  { key: 'right', label: 'Right Side', angle: '270°' },
]

export default function MultiViewUpload() {
  const [views, setViews] = useState({})
  const fileRefs = useRef({})

  const handleFile = (key, e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      setViews(prev => ({ ...prev, [key]: { file: f, preview: ev.target.result } }))
    }
    reader.readAsDataURL(f)
  }

  const removeView = (key) => {
    setViews(prev => { const n = { ...prev }; delete n[key]; return n })
  }

  const count = Object.keys(views).length

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <RotateCcw className="w-4 h-4 text-[#00e5c3]" />
        <h3 className="text-sm font-semibold text-white">Multi-View Upload</h3>
        <span className="text-[11px] text-[#5a7a5a] ml-1">({count}/4 — front required)</span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {VIEWS.map(v => (
          <div key={v.key}>
            <input
              ref={el => fileRefs.current[v.key] = el}
              type="file" accept="image/*"
              onChange={(e) => handleFile(v.key, e)}
              className="hidden"
            />
            {views[v.key] ? (
              <div className="relative rounded-lg overflow-hidden border border-[#00ff88]/30 bg-[#080d08]">
                <img src={views[v.key].preview} alt={v.label} className="w-full h-28 object-contain p-2" />
                <button onClick={() => removeView(v.key)} className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#ff6b2b]/80 flex items-center justify-center hover:bg-[#ff6b2b]">
                  <X className="w-2.5 h-2.5 text-white" />
                </button>
                <div className="px-2 py-1.5 text-center border-t border-[#1e3a1e]">
                  <span className="text-[11px] font-medium text-[#00ff88]">{v.label} · {v.angle}</span>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileRefs.current[v.key]?.click()}
                className={`rounded-lg border border-dashed p-3 h-40 flex flex-col items-center justify-center cursor-pointer transition-all ${
                  v.required
                    ? 'border-[#00ff88]/20 hover:border-[#00ff88]/40 hover:bg-[#00ff88]/[0.02]'
                    : 'border-[#1e3a1e] hover:border-[#2a5a2a] hover:bg-white/[0.01]'
                }`}
              >
                <Upload className="w-5 h-5 text-[#5a7a5a] mb-2" />
                <span className="text-xs font-medium text-[#8aab8a]">{v.label}</span>
                <span className="text-[10px] text-[#5a7a5a] mt-0.5">{v.angle}</span>
                {v.required && <span className="text-[10px] text-[#00ff88] mt-1.5">Required</span>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}