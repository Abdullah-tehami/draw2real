import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Sparkles, Pencil, Cpu, ArrowRight, Zap, ChevronRight, Gamepad2 } from 'lucide-react'
import ModelViewer from '../components/ModelViewer'
import Gallery from '../components/Gallery'

const fade = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.12, duration: 0.5, ease: 'easeOut' }
  })
}

export default function Home() {
  return (
    <div className="page-enter">
      {/* Hero */}
      <section className="relative min-h-[92vh] flex items-center overflow-hidden hero-bg scanlines">
        <div className="absolute top-10 left-1/3 w-[600px] h-[600px] bg-[#00ff88]/[0.04] rounded-full blur-[180px] pointer-events-none" />
        <div className="absolute bottom-10 right-1/4 w-[500px] h-[500px] bg-[#ff6b2b]/[0.03] rounded-full blur-[150px] pointer-events-none" />

        <div className="max-w-[1400px] mx-auto px-6 py-24 pt-28 relative z-10 w-full">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <motion.div initial="hidden" animate="visible" className="space-y-8">
              <motion.div variants={fade} custom={0}>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00ff88]/[0.08] border border-[#00ff88]/20 text-[#00ff88] text-xs font-semibold">
                  <Zap className="w-3 h-3" />
                  AI-Powered Game Asset Generation
                </span>
              </motion.div>

              <motion.h1 variants={fade} custom={1} className="text-5xl lg:text-6xl xl:text-7xl font-extrabold leading-[1.05] tracking-tight">
                <span className="text-white">Generate</span><br />
                <span className="font-display bg-gradient-to-r from-[#00ff88] via-[#00e5c3] to-[#00ff88] bg-clip-text text-transparent glow-text-green">Anything</span><br />
                <span className="text-white">in </span>
                <span className="font-display bg-gradient-to-r from-[#ff6b2b] to-[#ff8f5a] bg-clip-text text-transparent glow-text-orange">3D</span>
              </motion.h1>

              <motion.p variants={fade} custom={2} className="text-lg text-[#8aab8a] max-w-md leading-relaxed">
                Transform your 2D character sketches into game-ready 3D models using ControlNet, Stable Diffusion, and TripoSG — all powered by AI.
              </motion.p>

              <motion.div variants={fade} custom={3} className="flex flex-wrap gap-3">
                <Link to="/generate" className="neon-pulse px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#00cc6a] to-[#00aa55] hover:from-[#00ff88] hover:to-[#00cc6a] text-[#050a05] font-bold transition-all flex items-center gap-2 hover:scale-[1.02]">
                  <Sparkles className="w-4 h-4" /> Start Creating <ArrowRight className="w-4 h-4" />
                </Link>
                <Link to="/gallery" className="px-7 py-3.5 rounded-xl border border-[#1e3a1e] text-[#8aab8a] font-semibold hover:bg-[#00ff88]/[0.04] hover:border-[#00ff88]/30 hover:text-[#c0f0c0] transition-all">
                  Explore Library
                </Link>
              </motion.div>

              <motion.div variants={fade} custom={4} className="flex gap-10 pt-4">
                {[
                  { value: '500+', label: 'Models Created' },
                  { value: '~2 min', label: 'Generation Time' },
                  { value: '50K', label: 'Polygons' },
                ].map((s, i) => (
                  <div key={i}>
                    <p className="text-2xl font-bold text-white">{s.value}</p>
                    <p className="text-xs text-[#5a7a5a] mt-0.5">{s.label}</p>
                  </div>
                ))}
              </motion.div>
            </motion.div>

            {/* 3D Model — only one on page */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative"
            >
              <div className="absolute -inset-8 bg-gradient-to-r from-[#00ff88]/[0.06] via-transparent to-[#ff6b2b]/[0.06] rounded-3xl blur-2xl pointer-events-none" />
              <div className="relative rounded-2xl overflow-hidden border border-[#1e3a1e]/50 glow-green">
                <ModelViewer
                  modelUrl="https://modelviewer.dev/shared-assets/models/Astronaut.glb"
                  height="520px"
                  autoRotate={true}
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-24 grid-bg">
        <div className="max-w-[1400px] mx-auto px-6">
          <div className="gradient-line mb-16" />
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} className="text-center mb-14">
            <motion.p variants={fade} className="text-xs font-bold text-[#00ff88] uppercase tracking-[0.2em] mb-3 font-display">How It Works</motion.p>
            <motion.h2 variants={fade} custom={1} className="text-3xl lg:text-4xl font-bold text-white">
              Sketch to 3D in <span className="text-[#ff6b2b]">Three</span> Steps
            </motion.h2>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              { icon: Pencil, step: '01', title: 'Upload Sketch', desc: 'Upload your 2D character sketch — line art, colored images, or rough doodles all work.', color: '#00ff88' },
              { icon: Cpu, step: '02', title: 'AI Processing', desc: 'ControlNet + Stable Diffusion generates a detailed image, then TripoSG reconstructs it in 3D.', color: '#ff6b2b' },
              { icon: Gamepad2, step: '03', title: 'Get Game-Ready Model', desc: 'Download your GLB model. View it interactively or export to Unity, Unreal, or Blender.', color: '#00e5c3' },
            ].map((item, i) => (
              <motion.div key={i} initial="hidden" whileInView="visible" viewport={{ once: true }} custom={i} variants={fade}
                className="relative p-6 rounded-xl bg-[#111a11] border border-[#1e3a1e] hover:border-[#2a5a2a] transition-all group">
                <span className="absolute top-4 right-5 text-5xl font-black text-white/[0.03] font-display">{item.step}</span>
                <div className="w-11 h-11 rounded-lg flex items-center justify-center mb-4 shadow-lg"
                  style={{ background: `linear-gradient(135deg, ${item.color}, ${item.color}88)`, boxShadow: `0 0 20px ${item.color}20` }}>
                  <item.icon className="w-5 h-5 text-[#050a05]" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{item.title}</h3>
                <p className="text-sm text-[#8aab8a] leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Gallery */}
      <section className="py-20">
        <div className="max-w-[1400px] mx-auto px-6">
          <div className="gradient-line mb-16" />
          <div className="flex items-center justify-between mb-10">
            <div>
              <p className="text-xs font-bold text-[#00ff88] uppercase tracking-[0.2em] mb-2 font-display">Gallery</p>
              <h2 className="text-3xl font-bold text-white">Featured Models</h2>
            </div>
            <Link to="/gallery" className="flex items-center gap-1 text-sm text-[#8aab8a] hover:text-[#00ff88] transition-all">
              View All <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <Gallery />
        </div>
      </section>

      {/* Tech Stack */}
      <section className="py-16 border-t border-[#1e3a1e]/50">
        <div className="max-w-[1400px] mx-auto px-6">
          <p className="text-center text-xs font-bold text-[#5a7a5a] uppercase tracking-[0.2em] mb-6 font-display">Powered By</p>
          <div className="flex flex-wrap justify-center gap-3">
            {['ControlNet', 'Stable Diffusion v1.5', 'TripoSG', 'React', 'Three.js', 'PyTorch', 'FastAPI'].map((t, i) => (
              <span key={i} className="px-4 py-1.5 rounded-full border border-[#1e3a1e] text-[#5a7a5a] text-xs hover:text-[#00ff88] hover:border-[#00ff88]/30 transition-all">{t}</span>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}