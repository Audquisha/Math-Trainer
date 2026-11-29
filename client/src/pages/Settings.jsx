import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { requestProfile } from '../api/profile'

export default function Settings() {
  const { profile, setProfile, profileError } = useOutletContext()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const changeDarkMode = async (event) => {
    const darkMode = event.target.checked
    setSaving(true)
    setError('')
    try {
      const settings = await requestProfile('patch', '/settings', { darkMode })
      setProfile((current) => ({ ...current, darkMode: settings.darkMode }))
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem('accessToken')
        navigate('/login', { replace: true })
      } else {
        setError(err.response?.data?.message || 'Unable to save your settings.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto max-w-[1126px] p-5 text-center">
      <h1 className="mb-6 text-4xl">Settings</h1>
      {(error || profileError) && <p role="alert" className="mb-4 text-danger">{error || profileError}</p>}
      <label className="inline-flex items-center gap-3 text-heading">
        Dark Mode
        <span className="relative flex size-5 items-center justify-center">
          <input
            type="checkbox"
            checked={profile?.darkMode ?? false}
            disabled={!profile || saving}
            onChange={changeDarkMode}
            className="absolute size-full cursor-pointer appearance-none rounded border border-border bg-bg focus-visible:outline-accent disabled:cursor-not-allowed"
          />
          {profile?.darkMode && <span aria-hidden="true" className="pointer-events-none relative text-sm">X</span>}
        </span>
      </label>
    </main>
  )
}