import { Link, useNavigate } from 'react-router-dom'
import { Heart, Eye, User, PawPrint, Sword, Box } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useAuth } from '../context/AuthContext'
import * as api from '../api/client'

/** Fallback art for a model saved without a thumbnail. These are local
 *  lucide icons rather than remote images, so the gallery still renders
 *  with no internet connection. */
const CATEGORY_ICON = {
  Characters: User,
  Animals:    PawPrint,
  Weapons:    Sword,
  Objects:    Box,
}

export default function ModelCard({ model }) {
  const navigate = useNavigate()
  const { user } = useAuth()

  const [liked, setLiked]   = useState(!!model.liked)
  const [likes, setLikes]   = useState(model.likes ?? 0)
  const [busy, setBusy]     = useState(false)
  const [imgFailed, setImgFailed] = useState(false)

  // the gallery refetches on every filter change, so props can arrive with
  // fresher values than the state initialised on first mount
  useEffect(() => {
    setLiked(!!model.liked)
    setLikes(model.likes ?? 0)
  }, [model.id, model.liked, model.likes])

  const Icon = CATEGORY_ICON[model.category] || Box
  const showImage = model.thumbUrl && !imgFailed

  const handleLike = async (e) => {
    e.preventDefault()        // the card is a <Link>; don't navigate
    e.stopPropagation()

    if (!user) { navigate('/login'); return }
    if (busy) return

    // optimistic — the heart fills instantly, and reverts if the call fails
    const prevLiked = liked
    const prevLikes = likes
    setLiked(!liked)
    setLikes(liked ? likes - 1 : likes + 1)
    setBusy(true)

    try {
      const r = await api.toggleLike(model.id)
      setLiked(r.liked)
      setLikes(r.likes)
    } catch {
      setLiked(prevLiked)
      setLikes(prevLikes)
    }
    setBusy(false)
  }

  return (
    <Link
      to={`/model/${model.id}`}
      className="block model-card rounded-xl bg-[#111a11] overflow-hidden group cursor-pointer"
    >
      <div className="relative aspect-square bg-[#080d08] flex items-center justify-center p-6">
        {showImage ? (
          <img
            src={model.thumbUrl}
            alt={model.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain opacity-90 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 text-[#1e3a1e]">
            <Icon
              className="w-16 h-16 group-hover:text-[#2a5a2a] transition-colors duration-500"
              strokeWidth={1.25}
            />
            <span className="text-[10px] uppercase tracking-wider text-[#1e3a1e]">
              No preview
            </span>
          </div>
        )}

        {/* Ambient glow */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#00ff88]/[0.02] to-[#ff6b2b]/[0.02] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#050a05]/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />

        {/* Like button — a liked model keeps its filled heart visible so you
            can see at a glance what you've already liked */}
        <button
          onClick={handleLike}
          disabled={busy}
          title={user ? (liked ? 'Unlike' : 'Like') : 'Sign in to like'}
          className={`absolute top-3 right-3 w-9 h-9 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center transition-all hover:bg-black/60 ${
            liked ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          } ${busy ? 'cursor-wait' : ''}`}
        >
          <Heart
            className={`w-4 h-4 transition-all ${
              liked ? 'fill-[#ff6b2b] text-[#ff6b2b]' : 'text-white'
            }`}
          />
        </button>

        {/* Category badge */}
        <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#00ff88]/10 backdrop-blur-sm text-[#00ff88] border border-[#00ff88]/20 opacity-0 group-hover:opacity-100 transition-all">
          {model.category}
        </span>
      </div>

      <div className="p-4">
        <h3 className="text-sm font-semibold text-[#e8f5e8] truncate">
          {model.name}
        </h3>
        <div className="flex items-center justify-between mt-2 gap-2">
          <span className="text-xs text-[#5a7a5a] truncate">
            {model.author || 'Draw2Real'}
          </span>
          {/* both counts, labelled by their own icon — the original fell back
              to views when likes was 0, so a view count sat next to a heart */}
          <div className="flex items-center gap-3 text-xs text-[#5a7a5a] shrink-0">
            <span className="flex items-center gap-1">
              <Eye className="w-3 h-3" />
              {model.views ?? 0}
            </span>
            <span className="flex items-center gap-1">
              <Heart className={`w-3 h-3 ${liked ? 'fill-[#ff6b2b] text-[#ff6b2b]' : ''}`} />
              {likes}
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}
