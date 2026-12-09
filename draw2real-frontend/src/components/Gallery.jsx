import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import ModelCard from './ModelCard'
import { Search, Loader2, AlertCircle, Sparkles, X } from 'lucide-react'
import * as api from '../api/client'

// used until /api/categories answers, and if the backend is unreachable
const FALLBACK_CATEGORIES = [
  { name: 'All', count: null },
  { name: 'Characters', count: null },
  { name: 'Animals', count: null },
  { name: 'Weapons', count: null },
  { name: 'Objects', count: null },
]

const SORTS = [
  { value: 'recent',  label: 'Newest' },
  { value: 'popular', label: 'Most liked' },
  { value: 'views',   label: 'Most viewed' },
]

/** The API returns snake_case and relative paths. Expand the paths to absolute
 *  URLs and keep camelCase aliases so ModelCard works either way. */
const adapt = (m) => ({
  ...m,
  glbUrl:   api.fileUrl(m.glb_url),
  thumbUrl: api.fileUrl(m.thumb_url),
})

export default function Gallery() {
  const [search, setSearch]       = useState('')
  const [debounced, setDebounced] = useState('')
  const [category, setCategory]   = useState('All')
  const [sort, setSort]           = useState('recent')

  const [categories, setCategories] = useState(FALLBACK_CATEGORIES)
  const [models, setModels] = useState([])
  const [total, setTotal]   = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  // guards against out-of-order responses: type fast, and an earlier
  // request can resolve after a later one and overwrite the right results
  const reqId = useRef(0)

  // debounce the search box so every keystroke isn't a request
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  // category counts — refetched whenever the model list changes so the
  // numbers stay honest after a save or a delete
  useEffect(() => {
    api.getCategories()
      .then((d) => setCategories(d.categories))
      .catch(() => { /* keep the fallback list */ })
  }, [total])

  useEffect(() => {
    const mine = ++reqId.current
    setLoading(true)

    api.listModels({ category, q: debounced, sort, limit: 100 })
      .then((d) => {
        if (mine !== reqId.current) return      // a newer request is in flight
        setModels(d.models.map(adapt))
        setTotal(d.total)
        setError('')
      })
      .catch((e) => {
        if (mine !== reqId.current) return
        setModels([])
        setError(
          e instanceof TypeError
            ? 'Cannot reach the server. Is the backend running on port 8001?'
            : e.message
        )
      })
      .finally(() => {
        if (mine === reqId.current) setLoading(false)
      })
  }, [category, debounced, sort])

  const isFiltered = category !== 'All' || debounced !== ''

  const clearFilters = () => {
    setCategory('All')
    setSearch('')
  }

  return (
    <div className="space-y-8">
      {/* Filters */}
      <div className="flex flex-col items-center gap-5">
        <div className="flex items-center gap-3 flex-wrap justify-center">
          {categories.map((c) => (
            <button
              key={c.name}
              onClick={() => setCategory(c.name)}
              className={`filter-chip px-6 py-2 rounded-full text-sm font-semibold border transition-all ${
                category === c.name
                  ? 'active border-[#00ff88]'
                  : 'border-[#1e3a1e] text-[#8aab8a] hover:border-[#2a5a2a]'
              }`}
            >
              {c.name}
              {c.count !== null && c.count !== undefined && (
                <span className="ml-2 text-xs opacity-60">{c.count}</span>
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full max-w-2xl justify-center flex-wrap">
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#5a7a5a]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, description or prompt..."
              className="w-full pl-11 pr-10 py-2.5 rounded-lg bg-[#080d08] border border-[#1e3a1e] text-sm text-[#e8f5e8] placeholder-[#5a7a5a] focus:outline-none focus:border-[#00ff88]/40 transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#5a7a5a] hover:text-[#8aab8a] transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="py-2.5 px-4 rounded-lg bg-[#080d08] border border-[#1e3a1e] text-sm text-[#8aab8a] focus:outline-none focus:border-[#00ff88]/40 transition-all cursor-pointer"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>

        {/* result count — only once there is something to count */}
        {!loading && !error && total > 0 && (
          <p className="text-xs text-[#5a7a5a]">
            {total} model{total === 1 ? '' : 's'}
            {isFiltered && ' matching your filters'}
          </p>
        )}
      </div>

      {/* ---------------------------- states ---------------------------- */}
      {loading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div
              key={i}
              className="aspect-square rounded-xl bg-[#0a110a] border border-[#1e3a1e]/50 animate-pulse"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-20">
          <AlertCircle className="w-8 h-8 text-[#ff6b2b] mx-auto mb-4" />
          <p className="text-[#e8f5e8] text-lg mb-1">Couldn&apos;t load the library</p>
          <p className="text-[#5a7a5a] text-sm">{error}</p>
        </div>
      )}

      {!loading && !error && models.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {models.map((m) => (
            <ModelCard key={m.id} model={m} />
          ))}
        </div>
      )}

      {/* an empty library and an empty filter result are different problems,
          and the second message would be wrong for the first */}
      {!loading && !error && models.length === 0 && (
        isFiltered ? (
          <div className="text-center py-20">
            <p className="text-[#8aab8a] text-lg">No models found</p>
            <p className="text-[#5a7a5a] text-sm mt-1">
              Nothing matches {debounced && <>&ldquo;{debounced}&rdquo;</>}
              {debounced && category !== 'All' && ' in '}
              {category !== 'All' && category}
            </p>
            <button
              onClick={clearFilters}
              className="mt-5 px-5 py-2 rounded-lg border border-[#1e3a1e] text-sm text-[#8aab8a] hover:border-[#2a5a2a] hover:text-[#c0f0c0] transition-all"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="text-center py-20">
            <Sparkles className="w-8 h-8 text-[#00ff88]/40 mx-auto mb-4" />
            <p className="text-[#e8f5e8] text-lg">The library is empty</p>
            <p className="text-[#5a7a5a] text-sm mt-1">
              Generate a model and save it here to get started.
            </p>
            <Link
              to="/generate"
              className="inline-flex items-center gap-2 mt-5 px-6 py-2.5 rounded-lg bg-gradient-to-r from-[#00cc6a] to-[#00aa55] hover:from-[#00ff88] hover:to-[#00cc6a] text-[#050a05] text-sm font-bold transition-all"
            >
              <Sparkles className="w-4 h-4" />
              Create your first model
            </Link>
          </div>
        )
      )}
    </div>
  )
}
