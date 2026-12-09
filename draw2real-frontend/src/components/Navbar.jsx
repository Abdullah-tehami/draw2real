import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import { Menu, X, Sparkles, LogIn, LogOut, Gamepad2, Box } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

/** "muaaz_t" -> "MT", "muaaz" -> "M". The backend stores a username, not a
 *  full name, so splitting on a space alone would never find a second word. */
const initials = (name = '') =>
  name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || '?'

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const loc = useLocation()
  const navigate = useNavigate()
  const dropdownRef = useRef(null)

  const { user, loading, logout } = useAuth()

  // close the dropdown when clicking anywhere outside it
  useEffect(() => {
    if (!dropdownOpen) return
    const onClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [dropdownOpen])

  // close both menus on navigation
  useEffect(() => {
    setDropdownOpen(false)
    setOpen(false)
  }, [loc.pathname])

  const handleLogout = () => {
    logout()
    setDropdownOpen(false)
    navigate('/')
  }

  const links = [
    { to: '/', label: 'Home' },
    { to: '/gallery', label: 'Explore Library' },
    ...(user ? [{ to: '/my-assets', label: 'My Assets' }] : []),
    { to: '/generate', label: 'Start Generating' },
    { to: '/contact', label: 'Contact Us' },
  ]

  const isActive = (path) => loc.pathname === path

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-[#050a05]/85 backdrop-blur-xl border-b border-[#1e3a1e]/50">
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex items-center justify-between h-[80px]">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-[#00ff88] to-[#00aa55] flex items-center justify-center shadow-lg shadow-[#00ff88]/20 group-hover:shadow-[#00ff88]/40 transition-all">
              <Gamepad2 className="w-6 h-6 text-[#050a05]" />
            </div>
            <span className="font-display text-2xl font-bold tracking-wider">
              <span className="text-[#00ff88] glow-text-green">DRAW</span>
              <span className="text-[#ff6b2b]">2</span>
              <span className="text-white">REAL</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden lg:flex items-center gap-2">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={`px-5 py-2.5 rounded-lg text-[17px] font-semibold transition-all ${
                  isActive(l.to)
                    ? 'text-[#00ff88] bg-[#00ff88]/[0.1] border border-[#00ff88]/20'
                    : 'text-[#8aab8a] hover:text-[#c0f0c0] hover:bg-[#00ff88]/[0.06]'
                }`}
              >
                {l.label}
              </Link>
            ))}
          </div>

          {/* Right Actions */}
          <div className="hidden lg:flex items-center gap-5">
            {loading ? (
              /* the session is still being restored — a placeholder keeps the
                 login buttons from flashing on every page load */
              <div className="w-[180px] h-[46px] rounded-xl bg-[#111a11]/40 border border-[#1e3a1e]/50 animate-pulse" />
            ) : user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-3 px-5 py-2.5 rounded-xl border border-[#1e3a1e] hover:border-[#2a5a2a] transition-all bg-[#111a11]/40"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#00ff88] to-[#00aa55] flex items-center justify-center">
                    <span className="text-[#050a05] text-sm font-black">
                      {initials(user.username)}
                    </span>
                  </div>
                  <span className="text-[17px] font-bold text-[#c0f0c0]">
                    {user.username}
                  </span>
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-3 w-64 rounded-xl bg-[#0a110a] border border-[#1e3a1e] shadow-2xl shadow-black/60 overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#1e3a1e] bg-[#111a11]">
                      <p className="text-base font-bold text-white truncate">
                        {user.username}
                      </p>
                      <p className="text-sm text-[#5a7a5a] mt-0.5 truncate">
                        {user.email}
                      </p>
                    </div>
                    <div className="py-2">
                      <Link
                        to="/my-assets"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-3 px-5 py-3 text-[16px] text-[#8aab8a] hover:bg-[#00ff88]/[0.08] hover:text-[#c0f0c0] transition-all"
                      >
                        <Box className="w-5 h-5" /> My Assets
                      </Link>
                    </div>
                    <div className="border-t border-[#1e3a1e] py-2">
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 px-5 py-3 text-[16px] text-[#ff6b2b] hover:bg-[#ff6b2b]/[0.08] transition-all w-full font-semibold"
                      >
                        <LogOut className="w-5 h-5" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  to="/login"
                  className="px-7 py-3 rounded-xl text-[17px] font-bold text-[#8aab8a] hover:text-white transition-all flex items-center gap-2 border border-[#1e3a1e] hover:border-[#2a5a2a] hover:bg-[#111a11]"
                >
                  <LogIn className="w-5 h-5" />
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-7 py-3 rounded-xl text-[17px] text-[#050a05] bg-gradient-to-r from-[#00cc6a] to-[#00aa55] hover:from-[#00ff88] hover:to-[#00cc6a] font-extrabold transition-all flex items-center gap-2 shadow-lg shadow-[#00ff88]/10"
                >
                  Register
                </Link>
              </div>
            )}

            <Link
              to="/generate"
              className="px-7 py-3 rounded-xl bg-gradient-to-r from-[#00cc6a] to-[#00aa55] hover:from-[#00ff88] hover:to-[#00cc6a] text-[#050a05] text-[17px] font-extrabold transition-all flex items-center gap-2 shadow-xl shadow-[#00ff88]/20 hover:scale-[1.02] active:scale-[0.98]"
            >
              <Sparkles className="w-5 h-5" />
              Create 3D
            </Link>
          </div>

          {/* Mobile Toggle */}
          <button
            className="lg:hidden text-[#8aab8a] p-2"
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="w-8 h-8" /> : <Menu className="w-8 h-8" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu — opacity is /95, not /fb: Tailwind silently drops an
          invalid opacity value, which left this panel fully transparent */}
      {open && (
        <div className="lg:hidden border-t border-[#1e3a1e] bg-[#050a05]/95 backdrop-blur-2xl h-screen">
          <div className="px-6 py-8 space-y-3">
            {user && (
              <div className="flex items-center gap-4 px-5 py-4 mb-4 rounded-xl bg-[#00ff88]/[0.05] border border-[#1e3a1e]">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#00ff88] to-[#00aa55] flex items-center justify-center shrink-0">
                  <span className="text-[#050a05] text-sm font-black">
                    {initials(user.username)}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-lg font-bold text-white truncate">
                    {user.username}
                  </p>
                  <p className="text-sm text-[#5a7a5a] truncate">{user.email}</p>
                </div>
              </div>
            )}

            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setOpen(false)}
                className={`block px-5 py-4 rounded-xl text-lg font-bold ${
                  isActive(l.to)
                    ? 'text-[#00ff88] bg-[#00ff88]/[0.1]'
                    : 'text-[#8aab8a]'
                }`}
              >
                {l.label}
              </Link>
            ))}

            <div className="pt-6 border-t border-[#1e3a1e] mt-6">
              {user ? (
                <button
                  onClick={() => {
                    handleLogout()
                    setOpen(false)
                  }}
                  className="w-full py-4 rounded-xl text-lg text-[#ff6b2b] border border-[#ff6b2b]/20 font-bold"
                >
                  Sign Out
                </button>
              ) : (
                <div className="flex flex-col gap-4">
                  <Link
                    to="/login"
                    onClick={() => setOpen(false)}
                    className="w-full py-4 rounded-xl text-lg text-[#8aab8a] border border-[#1e3a1e] text-center font-bold"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setOpen(false)}
                    className="w-full py-4 rounded-xl text-lg text-[#050a05] bg-[#00cc6a] text-center font-black"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  )
}
