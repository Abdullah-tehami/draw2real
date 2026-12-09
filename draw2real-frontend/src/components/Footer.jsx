import { Gamepad2 } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="border-t border-[#1e3a1e]/50 mt-40 bg-[#050a05]">
      <div className="max-w-[1400px] mx-auto px-6 pt-16 pb-10">
        <div className="grid md:grid-cols-4 gap-10">
          {/* Logo & Description */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#00ff88] to-[#00aa55] flex items-center justify-center">
                <Gamepad2 className="w-4 h-4 text-[#050a05]" />
              </div>
              <span className="font-display text-base font-bold tracking-wider">
                <span className="text-[#00ff88]">DRAW</span>
                <span className="text-[#ff6b2b]">2</span>
                <span className="text-white">REAL</span>
              </span>
            </div>
            <p className="text-sm text-[#5a7a5a] leading-relaxed">
              AI-powered sketch to 3D model generation platform for game developers and creators.
            </p>
          </div>

          {/* Platform Links */}
          <div>
            <p className="text-xs font-bold text-[#8aab8a] uppercase tracking-wider mb-4 font-display">Platform</p>
            <div className="space-y-3">
              {[
                { to: '/', label: 'Home' },
                { to: '/generate', label: 'Generate' },
                { to: '/gallery', label: 'Gallery' },
                { to: '/contact', label: 'Contact' },
              ].map(l => (
                <Link key={l.to} to={l.to} className="block text-sm text-[#5a7a5a] hover:text-[#00ff88] transition-all">
                  {l.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Tech Stack */}
          <div>
            <p className="text-xs font-bold text-[#8aab8a] uppercase tracking-wider mb-4 font-display">Tech Stack</p>
            <div className="space-y-3">
              {['ControlNet + SD 1.5', 'TripoSG', 'React + Three.js', 'FastAPI + PyTorch'].map(t => (
                <p key={t} className="text-sm text-[#5a7a5a]">{t}</p>
              ))}
            </div>
          </div>

          {/* Credits */}
          <div className="md:text-right">
            <p className="text-xs font-bold text-[#8aab8a] uppercase tracking-wider mb-4 font-display">Project Info</p>
            <div className="space-y-2">
              <p className="text-sm text-[#8aab8a] font-semibold">Final Year Project</p>
              <p className="text-sm text-[#5a7a5a]">Session 2025-2026</p>
              <p className="text-sm text-[#5a7a5a]">Department of Computer Science</p>
              <p className="text-sm text-[#5a7a5a]">COMSATS University Islamabad, Lahore</p>
              <p className="text-sm text-[#00e5c3] mt-3 font-medium">Arooj Nadeem · Abdullah Tehami</p>
            </div>
          </div>
        </div>

        <div className="gradient-line mt-10 mb-6" />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[12px] text-[#3a5a3a]">
            © 2026 Draw2Real. All rights reserved.
          </p>
          <p className="text-[12px] text-[#3a5a3a]">
            Built with ControlNet, Stable Diffusion & TripoSG
          </p>
        </div>
      </div>
    </footer>
  )
}