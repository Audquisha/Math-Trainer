import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { requestPractice } from '../api/practice'
import Practice from '../components/practice/Practice'
import TopicPicker from '../components/practice/TopicPicker'
import Button from '../components/ui/Button'
import useSelectedTopic from '../hooks/useSelectedTopic'
import useTopics from '../hooks/useTopics'

export default function Home() {
  const { topics, error: topicsError, reload: reloadTopics } = useTopics()
  const [topic, selectTopic] = useSelectedTopic(topics?.filter((topic) => topic.unlocked))
  const topicId = topic?.id
  const [practice, setPractice] = useState(null)
  const [showPractice, setShowPractice] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const requestPending = useRef(false)
  const navigate = useNavigate()

  const handleError = useCallback((err) => {
    if (err.response?.status === 401) {
      sessionStorage.removeItem('accessToken')
      navigate('/login', { replace: true })
    } else if (err.code !== 'ERR_CANCELED') {
      setError(err.response?.data?.message || 'Unable to load practice. Please try again.')
    }
  }, [navigate])

  useEffect(() => {
    if (!sessionStorage.getItem('accessToken')) {
      navigate('/login', { replace: true })
      return
    }
    if (!topicId) return
    const controller = new AbortController()
    requestPractice('get', `/${topicId}`, undefined, controller.signal).then(setPractice).catch(handleError)
    return () => controller.abort()
  }, [handleError, navigate, topicId])

  const updatePractice = useCallback(async (action, data) => {
    if (requestPending.current) return null
    requestPending.current = true
    setBusy(true)
    setError('')
    try {
      let next
      try {
        next = await requestPractice(action ? 'post' : 'get', `/${topicId}${action}`, data)
      } catch (err) {
        if (err.response?.status !== 409) throw err
        next = await requestPractice('get', `/${topicId}`)
        if (action && !next.attemptNumber) throw err
      }
      setPractice(next)
      if (next.completed) reloadTopics()
      return next
    } catch (err) {
      handleError(err)
      return null
    } finally {
      requestPending.current = false
      setBusy(false)
    }
  }, [handleError, reloadTopics, topicId])

  const chooseTopic = (next) => {
    if (next === topicId) return
    setPractice(null)
    setError('')
    selectTopic(next)
  }

  const openPractice = async () => {
    const next = await updatePractice('/start')
    if (next) setShowPractice(true)
  }

  const inProgress = practice?.attemptNumber > 0 && !practice.completed

  const startOver = async () => {
    const next = await updatePractice('/retry', { attemptNumber: practice.attemptNumber })
    if (next) setShowPractice(true)
  }

  return (
    <main className="mx-auto max-w-[1126px] p-5 text-center">
      <h1 className="my-8 text-[56px] tracking-[-1.68px] max-lg:my-5 max-lg:text-4xl">Math practice</h1>
      {(error || topicsError) && (
        <div role="alert" className="mb-4 flex flex-col items-center gap-2 text-danger">
          <p>{error || topicsError}</p>
          {error && <Button disabled={busy} onClick={() => updatePractice('')}>Reload practice</Button>}
        </div>
      )}
      {!practice && !error && !topicsError && <p>Loading practice...</p>}
      {topics && !showPractice && (
        <div className="mb-6">
          <TopicPicker topics={topics} value={topicId} onChange={chooseTopic} disableLocked />
        </div>
      )}
      {practice && !showPractice && (
        <div className="flex flex-col items-center gap-2">
          <Button disabled={busy} onClick={openPractice}>
            {inProgress ? `Continue ${topic.label} attempt ${practice.attemptNumber}` : `Practice ${topic.label}`}
          </Button>
          {inProgress && <Button disabled={busy} onClick={startOver}>Start over (counts as a loss)</Button>}
        </div>
      )}
      {practice && showPractice && (
        <Practice
          practice={practice}
          topicLabel={topic.label}
          busy={busy}
          onRequest={updatePractice}
          onClose={() => setShowPractice(false)}
        />
      )}
    </main>
  )
}
