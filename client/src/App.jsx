import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login.jsx'
import Home from './pages/Home.jsx'
import Sessions from './pages/Sessions.jsx'
import Profile from './pages/Profile.jsx'
import AppLayout from './components/layout/AppLayout.jsx'
import Leaderboard from './pages/Leaderboard'
import Teacher from './pages/Teacher.jsx'
import Settings from './pages/Settings.jsx'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" />} />
        <Route path="/login" element={<Login />} />
        <Route element={<AppLayout />}>
          <Route path="/home" element={<Home />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/teacher" element={<Teacher />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App