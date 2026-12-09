import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Home from './pages/Home'
import Generate from './pages/Generate'
import GalleryPage from './pages/GalleryPage'
import ModelDetail from './pages/ModelDetail'
import Login from './pages/Login'
import Register from './pages/Register'
import MyAssets from './pages/MyAssets' // <-- 1. Imported the new page

function App() {
  return (
    <Router>
      <div className="min-h-screen flex flex-col bg-[#050a05]">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/generate" element={<Generate />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/model/:id" element={<ModelDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/my-assets" element={<MyAssets />} /> {/* <-- 2. Added the new route */}
          </Routes>
        </main>
        <Footer />
      </div>
    </Router>
  )
}

export default App