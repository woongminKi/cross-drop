import { Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import TransferPage from './pages/TransferPage'

function App() {
  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/transfer/:roomId" element={<TransferPage />} />
      </Routes>
    </div>
  )
}

export default App
