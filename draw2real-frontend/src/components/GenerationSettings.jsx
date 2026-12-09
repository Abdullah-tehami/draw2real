import { useState } from 'react'
import { Sliders, Zap, Network, Settings2 } from 'lucide-react'

export default function GenerationSettings() {
  // State for the sliders (default values typical for SD/ControlNet pipelines)
  const [params, setParams] = useState({
    guidanceScale: 7.5,
    steps: 30,
    controlNetStrength: 0.8
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setParams(prev => ({ ...prev, [name]: parseFloat(value) }))
  }

  return (
    <div className="rounded-2xl bg-[#111a11] border border-[#1e3a1e] p-6 w-full max-w-sm">
      <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[#1e3a1e]">
        <Settings2 className="w-5 h-5 text-[#00ff88]" />
        <h3 className="text-lg font-bold text-white">Generation Parameters</h3>
      </div>

      <div className="flex flex-col gap-8">
        {/* Guidance Scale (CFG) */}
        <div>
          <div className="flex justify-between items-center mb-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#8aab8a]">
              <Network className="w-4 h-4" />
              Guidance Scale (CFG)
            </label>
            <span className="bg-[#1e3a1e] text-[#00ff88] text-xs font-bold px-2 py-1 rounded-md min-w-[3rem] text-center">
              {params.guidanceScale}
            </span>
          </div>
          <input
            type="range"
            name="guidanceScale"
            min="1"
            max="20"
            step="0.1"
            value={params.guidanceScale}
            onChange={handleChange}
            className="w-full h-2 bg-[#080d08] rounded-lg appearance-none cursor-pointer border border-[#1e3a1e] accent-[#00ff88] hover:accent-[#00cc6a] transition-all"
          />
          <p className="text-xs text-[#5a7a5a] mt-2">
            Higher values force the AI to follow your prompt more strictly.
          </p>
        </div>

        {/* Inference Steps */}
        <div>
          <div className="flex justify-between items-center mb-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#8aab8a]">
              <Zap className="w-4 h-4" />
              Inference Steps
            </label>
            <span className="bg-[#1e3a1e] text-[#00ff88] text-xs font-bold px-2 py-1 rounded-md min-w-[3rem] text-center">
              {params.steps}
            </span>
          </div>
          <input
            type="range"
            name="steps"
            min="10"
            max="100"
            step="1"
            value={params.steps}
            onChange={handleChange}
            className="w-full h-2 bg-[#080d08] rounded-lg appearance-none cursor-pointer border border-[#1e3a1e] accent-[#00ff88] hover:accent-[#00cc6a] transition-all"
          />
          <p className="text-xs text-[#5a7a5a] mt-2">
            More steps mean higher quality, but generation takes longer.
          </p>
        </div>

        {/* ControlNet Conditioning */}
        <div>
          <div className="flex justify-between items-center mb-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#8aab8a]">
              <Sliders className="w-4 h-4" />
              ControlNet Strength
            </label>
            <span className="bg-[#1e3a1e] text-[#00ff88] text-xs font-bold px-2 py-1 rounded-md min-w-[3rem] text-center">
              {params.controlNetStrength.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            name="controlNetStrength"
            min="0.0"
            max="2.0"
            step="0.05"
            value={params.controlNetStrength}
            onChange={handleChange}
            className="w-full h-2 bg-[#080d08] rounded-lg appearance-none cursor-pointer border border-[#1e3a1e] accent-[#00ff88] hover:accent-[#00cc6a] transition-all"
          />
          <p className="text-xs text-[#5a7a5a] mt-2">
            How heavily the initial sketch structure influences the 3D output.
          </p>
        </div>
      </div>
    </div>
  )
}