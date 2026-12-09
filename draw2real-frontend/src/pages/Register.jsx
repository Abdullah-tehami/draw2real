import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus, Eye, EyeOff, Gamepad2, ArrowRight, Check, AlertCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function Register() {
  const navigate = useNavigate()
  const { user, register } = useAuth()

  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const [form, setForm] = useState({
    username: '', email: '', password: '', confirmPassword: '',
  })

  // already signed in? nothing to do here
  useEffect(() => {
    if (user) navigate('/', { replace: true })
  }, [user, navigate])

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setError('')
  }

  // thresholds match the backend's 8-character minimum
  const getPasswordStrength = (pass) => {
    if (!pass) return { level: 0, label: '', color: '' }
    let score = 0
    if (pass.length >= 8) score++
    if (pass.length >= 12) score++
    if (/[A-Z]/.test(pass)) score++
    if (/[0-9]/.test(pass)) score++
    if (/[^A-Za-z0-9]/.test(pass)) score++
    if (score <= 1) return { level: 1, label: 'Weak', color: '#ff6b2b' }
    if (score <= 3) return { level: 2, label: 'Medium', color: '#ffaa00' }
    return { level: 3, label: 'Strong', color: '#00ff88' }
  }

  const strength = getPasswordStrength(form.password)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const username = form.username.trim()
    const email    = form.email.trim()

    // these mirror the backend's checks so a mistake is caught before
    // the round trip instead of coming back as a 400
    if (!username || !email || !form.password || !form.confirmPassword) {
      setError('Please fill in all fields')
      return
    }
    if (username.length < 3) {
      setError('Username must be at least 3 characters')
      return
    }
    if (/\s/.test(username)) {
      setError('Username cannot contain spaces — try underscores instead')
      return
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setError('Enter a valid email address')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    try {
      await register(username, email, form.password)
      navigate('/', { replace: true })
    } catch (err) {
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
      <div className="fixed top-20 right-1/3 w-[500px] h-[500px] bg-[#00ff88]/[0.03] rounded-full blur-[180px] pointer-events-none" />
      <div className="fixed bottom-20 left-1/3 w-[400px] h-[400px] bg-[#ff6b2b]/[0.02] rounded-full blur-[150px] pointer-events-none" />

      <div className="w-full max-w-lg relative z-10">
        {/* Logo */}
        <div className="text-center mb-10">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#00ff88] to-[#00aa55] flex items-center justify-center shadow-lg shadow-[#00ff88]/20 mb-5">
            <Gamepad2 className="w-8 h-8 text-[#050a05]" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Create your account</h1>
          <p className="text-base text-[#5a7a5a]">Start generating 3D models in minutes</p>
        </div>

        {/* Form Card */}
        <div className="rounded-2xl bg-[#111a11] border border-[#1e3a1e] p-10">
          <form onSubmit={handleSubmit} className="flex flex-col gap-6">
            {/* Username — this is what shows as the author on every model,
                so it is a handle, not a full name */}
            <div>
              <label className="block text-sm font-semibold text-[#8aab8a] mb-3">
                Username
              </label>
              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                autoComplete="username"
                placeholder="muaaz_t"
                className="block w-full h-14 px-6 rounded-xl bg-[#080d08] border border-[#1e3a1e] text-base text-[#e8f5e8] placeholder-[#3a5a3a] focus:outline-none focus:border-[#00ff88]/50 focus:shadow-[0_0_0_3px_rgba(0,255,136,0.08)] transition-all"
              />
              <p className="text-xs text-[#3a5a3a] mt-2">
                Shown publicly as the author on your models. No spaces.
              </p>
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-[#8aab8a] mb-3">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                placeholder="you@example.com"
                className="block w-full h-14 px-6 rounded-xl bg-[#080d08] border border-[#1e3a1e] text-base text-[#e8f5e8] placeholder-[#3a5a3a] focus:outline-none focus:border-[#00ff88]/50 focus:shadow-[0_0_0_3px_rgba(0,255,136,0.08)] transition-all"
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-semibold text-[#8aab8a] mb-3">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  placeholder="Min 8 characters"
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

              {/* Strength indicator */}
              {form.password && (
                <div className="mt-3 space-y-2">
                  <div className="flex gap-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-1.5 flex-1 rounded-full transition-all duration-300"
                        style={{ background: i <= strength.level ? strength.color : '#1e3a1e' }}
                      />
                    ))}
                  </div>
                  <p className="text-xs font-semibold" style={{ color: strength.color }}>
                    {strength.label} password
                    {form.password.length < 8 && (
                      <span className="text-[#5a7a5a] font-normal">
                        {' '}· {8 - form.password.length} more character
                        {8 - form.password.length === 1 ? '' : 's'} needed
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label className="block text-sm font-semibold text-[#8aab8a] mb-3">
                Confirm Password
              </label>
              <div className="relative">
                <input
                  type="password"
                  name="confirmPassword"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  className="block w-full h-14 px-6 pr-14 rounded-xl bg-[#080d08] border border-[#1e3a1e] text-base text-[#e8f5e8] placeholder-[#3a5a3a] focus:outline-none focus:border-[#00ff88]/50 focus:shadow-[0_0_0_3px_rgba(0,255,136,0.08)] transition-all"
                />
                {form.confirmPassword && form.password === form.confirmPassword && (
                  <div className="absolute right-4 top-1/2 -translate-y-1/2">
                    <div className="w-7 h-7 rounded-full bg-[#00ff88]/20 flex items-center justify-center">
                      <Check className="w-4 h-4 text-[#00ff88]" />
                    </div>
                  </div>
                )}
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
                  Creating account...
                </span>
              ) : (
                <>
                  <UserPlus className="w-5 h-5" />
                  Create Account
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Login link */}
        <p className="text-center text-base text-[#5a7a5a] mt-8">
          Already have an account?{' '}
          <Link
            to="/login"
            className="text-[#00ff88] hover:text-[#00cc6a] font-semibold transition-all"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
