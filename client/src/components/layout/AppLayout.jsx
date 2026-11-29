import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { requestProfile } from '../../api/profile'
import TopBar from './TopBar'

export default function AppLayout() {
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState('')
  const navigate = useNavigate()
  const darkMode = profile?.darkMode ?? false

  useEffect(() => {
    if (!sessionStorage.getItem('accessToken')) {
      navigate('/login', { replace: true })
      return
    }
    const controller = new AbortController()
    requestProfile('get', '', undefined, controller.signal)
      .then(setProfile)
      .catch((err) => {
        if (err.response?.status === 401) {
          sessionStorage.removeItem('accessToken')
          navigate('/login', { replace: true })
        } else if (err.code !== 'ERR_CANCELED') {
          setProfileError(err.response?.data?.message || 'Unable to load your settings.')
        }
      })
    return () => controller.abort()
  }, [navigate])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    return () => document.documentElement.classList.remove('dark')
  }, [darkMode])

  return (
    <>
      <TopBar role={profile?.role} />
      <Outlet context={{ profile, setProfile, profileError }} />
    </>
  )
}