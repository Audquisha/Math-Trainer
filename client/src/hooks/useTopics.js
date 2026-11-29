import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { requestPractice } from '../api/practice'

export default function useTopics() {
  const [standing, setStanding] = useState(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  const reload = useCallback((signal) =>
    requestPractice('get', '/topics', undefined, signal)
      .then(setStanding)
      .catch((err) => {
        if (err.response?.status === 401) {
          sessionStorage.removeItem('accessToken')
          navigate('/login', { replace: true })
        } else if (err.code !== 'ERR_CANCELED') {
          setError(err.response?.data?.message || 'Unable to load topics.')
        }
      }), [navigate])

  useEffect(() => {
    if (!sessionStorage.getItem('accessToken')) return
    const controller = new AbortController()
    reload(controller.signal)
    return () => controller.abort()
  }, [reload])

  return { topics: standing?.topics ?? null, overallRank: standing?.rank ?? null, error, reload }
}
