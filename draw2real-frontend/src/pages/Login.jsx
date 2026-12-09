import { useState, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { LogIn, Eye, EyeOff, Gamepad2, ArrowRight, AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const navigate  = useNavigate()
  const location  = useLocation()
  const { user, login } = useAuth()

  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const [form, setForm]         = useState({ identifier: '', password: '' })

  // where to land after a successful sign-in — back where they came from,
  // or the home page if they opened /login directly
  const from = location.state?.from?.pathname || '/'

  // already signed in? don't show the form at all
  useEffect(() => {
    if (user) navigate(from, { replace: true })
  }, [user, from, navigate])

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!form.identifier.trim() || !form.password) {
      setError('Please fill in all fields')
      return
    }

    setLoading(true)
    try {
      await login(form.identifier.trim(), form.password)
      navigate(from, { replace: true })
    } catch (err) {
      // a dead backend throws TypeError('Failed to fetch'), which tells the
      // user nothing — translate it into something actionable
      setError(
        err instanceof TypeError
          ? 'Cannot reach the server. Is the backend running on port 8001?'
          : err.message
      )
      setLoading(false)
    }
  }

  return (
    <div className="page-enter min-h-screen flex items-center justify-center px-6 py-32">
      <div className="fixed top-20 left-1/3 w-[500px] h-[500px] bg-[#00ff88]/[0.03] rounded-full blur-[180px] pointer-events-none" />
      <div className="fixed bottom-20 right-1/3 w-[400px] h-[400px] bg-[#ff6b2b]/[0.02] rounded-full blur-[150px] pointer-events-none" />

      <div className="w-full max-w-lg relative z-10">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#00ff88] to-[#00aa55] flex items-center justify-center shadow-lg shadow-[#00ff88]/20 mb-5">
            <Gamepad2 className="w-8 h-8 text-[#050a05]" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Welcome back</h1>
          <p className="text-base text-[#5a7a5a]">Sign in to your Draw2Real account</p>
        </div>

        {/* Form Card */}
        <div className="rounded-2xl bg-[#111a11] border border-[#1e3a1e] p-10">
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {/* Identifier — username OR email, so type="text" not "email":
                type="email" would make the browser reject a bare username */}
            <div>
              <label className="block text-sm font-semibold text-[#8aab8a] mb-3">
                Username or Email
              </label>
              <input
                type="text"
                name="identifier"
                value={form.identifier}
                onChange={handleChange}
                autoComplete="username"
                placeholder="muaaz  or  you@example.com"
                className="block w-full h-14 px-6 rounded-xl bg-[#080d08] border border-[#1e3a1e] text-base text-[#e8f5e8] placeholder-[#3a5a3a] focus:outline-none focus:border-[#00ff88]/50 focus:shadow-[0_0_0_3px_rgba(0,255,136,0.08)] transition-all"
              />
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-semibold text-[#8aab8a]">Password</label>
                <span
                  title="Not implemented yet"
                  className="text-xs text-[#3a5a3a] cursor-not-allowed select-none"
                >
                  Forgot password? <span className="opacity-60">(soon)</span>
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="block w-full h-14 px-6 pr-14 rounded-xl bg-[#080d08] border border-[#1e3a1e] text-base text-[#e8f5e8] placeholder-[#3a5a3a] focus:outline-none focus:border-[#00ff88]/50 focus:shadow-[0_0_0_3px_rgba(0,255,136,0.08)] transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#3a5a3a] hover:text-[#8aab8a] transition-all p-1"
                >
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="p-4 rounded-xl bg-[#ff6b2b]/10 border border-[#ff6b2b]/20 text-[#ff6b2b] text-sm flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className={`w-full py-4 rounded-xl font-bold text-base flex items-center justify-center gap-3 transition-all mt-2 ${
                loading
                  ? 'bg-[#1e3a1e] text-[#5a7a5a] cursor-not-allowed'
                  : 'bg-gradient-to-r from-[#00cc6a] to-[#00aa55] hover:from-[#00ff88] hover:to-[#00cc6a] text-[#050a05] shadow-lg shadow-[#00ff88]/20 hover:shadow-[#00ff88]/40'
              }`}
            >
              {loading ? (
                <span className="flex items-center gap-3">
                  <span className="w-5 h-5 border-2 border-[#5a7a5a] border-t-transparent rounded-full animate-spin" />
                  Signing in...
                </span>
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  Sign In
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="flex items-center gap-4 my-8">
            <div className="flex-1 h-px bg-[#1e3a1e]" />
            <span className="text-xs text-[#3a5a3a] uppercase tracking-wider font-medium">
              or continue with
            </span>
            <div className="flex-1 h-px bg-[#1e3a1e]" />
          </div>

          {/* OAuth — disabled on purpose: no provider is wired up, and a button
              that silently does nothing is worse than one that says so */}
          <div className="grid grid-cols-2 gap-4">
            {['Google', 'GitHub'].map((p) => (
              <button
                key={p}
                type="button"
                disabled
                title="OAuth is not set up for this project"
                className="py-3.5 rounded-xl border border-[#1e3a1e]/60 text-sm font-medium text-[#3a5a3a] cursor-not-allowed flex items-center justify-center gap-2"
              >
                {p}
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1e3a1e]/50 uppercase tracking-wide">
                  Soon
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Register link */}
        <p className="text-center text-base text-[#5a7a5a] mt-8">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="text-[#00ff88] hover:text-[#00cc6a] font-semibold transition-all"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  )
}
