import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { api, LOGGED_OUT } from './lib/api'
import Auth from './pages/Auth'
import Expenses from './pages/Expenses'
import Home from './pages/Home'
import Interview from './pages/Interview'
import SharedFile from './pages/SharedFile'
import Vault from './pages/Vault'

export default function App() {
  const [user, setUser] = useState(api.currentUser)
  useEffect(() => {
    const out = () => setUser(null)
    window.addEventListener(LOGGED_OUT, out)
    return () => window.removeEventListener(LOGGED_OUT, out)
  }, [])
  return (
    <Routes>
      <Route path="/s/:token" element={<SharedFile />} />
      {user ? (
        <Route element={<Layout user={user} onLogout={() => { api.logout(); setUser(null) }} />}>
          <Route index element={<Home name={user.name} />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="vault" element={<Vault />} />
          <Route path="interview" element={<Interview />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      ) : (
        <>
          <Route path="/signup" element={<Auth key="signup" signup onDone={setUser} />} />
          <Route path="/login" element={<Auth key="login" onDone={setUser} />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </>
      )}
    </Routes>
  )
}
