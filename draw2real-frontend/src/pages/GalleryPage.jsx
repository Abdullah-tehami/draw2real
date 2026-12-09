import Gallery from '../components/Gallery'

export default function GalleryPage() {
  return (
    <div className="page-enter max-w-[1400px] mx-auto px-6 py-12 pt-24">
      <div className="mb-10">
        <p className="text-xs font-bold text-[#00ff88] uppercase tracking-[0.2em] mb-3 font-display">Library</p>
        <h1 className="text-3xl lg:text-4xl font-bold text-white mb-2">
          Explore <span className="text-[#ff6b2b]">3D</span> Models
        </h1>
        <p className="text-sm text-[#8aab8a]">
          Browse AI-generated 3D models across different categories
        </p>
      </div>
      <Gallery />
    </div>
  )
}