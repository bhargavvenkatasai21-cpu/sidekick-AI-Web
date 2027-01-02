import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import AlertProvider from '@/shared/ui/AlertProvider'
import Layout from './Layout'
import { authApi } from '@/features/auth/api'
import { LOGGED_OUT } from '@/shared/lib/http'
import AllExpenses from '@/features/expenses/AllExpenses'
import Auth from '@/features/auth/Auth'
import Expenses from '@/features/expenses/Expenses'
import ForgotPassword from '@/features/auth/ForgotPassword'
import FriendFiles from '@/features/vault/FriendFiles'
import Friends from '@/features/friends/Friends'
import History from '@/features/interview/History'
import Home from '@/features/home/Home'
import Insights from '@/features/expenses/Insights'
import Interview from '@/features/interview/Interview'
import JoinRoom from '@/features/nearby/JoinRoom'
import Nearby from '@/features/nearby/Nearby'
import Profile from '@/features/profile/Profile'
import ResumeCheck from '@/features/interview/ResumeCheck'
import SharedFile from '@/features/vault/SharedFile'
import TripPage from '@/features/trips/TripPage'
import Trips from '@/features/trips/Trips'
import Vault from '@/features/vault/Vault'

export default function App() {
  const [user, setUser] = useState(authApi.currentUser)
  useEffect(() => {
    const out = () => setUser(null)
    window.addEventListener(LOGGED_OUT, out)
    return () => window.removeEventListener(LOGGED_OUT, out)
  }, [])
  return (
    <AlertProvider>
      <Routes>
      <Route path="/s/:token" element={<SharedFile />} />
      <Route path="/join/:code?" element={<JoinRoom />} />
      {user ? (
        <Route element={<Layout user={user} onLogout={() => { authApi.logout(); setUser(null) }} />}>
          <Route index element={<Home name={user.name} />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="expenses/all" element={<AllExpenses />} />
          <Route path="expenses/insights" element={<Insights />} />
          <Route path="vault" element={<Vault />} />
          <Route path="vault/friends" element={<FriendFiles />} />
          <Route path="vault/nearby" element={<Nearby />} />
          <Route path="interview" element={<Interview />} />
          <Route path="interview/resume" element={<ResumeCheck />} />
          <Route path="interview/history" element={<History />} />
          <Route path="trips" element={<Trips />} />
          <Route path="trips/:id" element={<TripPage />} />
          <Route path="friends" element={<Friends />} />
          <Route path="profile" element={<Profile onChange={setUser} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      ) : (
        <>
          <Route path="/signup" element={<Auth key="signup" signup onDone={setUser} />} />
          <Route path="/login" element={<Auth key="login" onDone={setUser} />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </>
      )}
      </Routes>
    </AlertProvider>
  )
}
