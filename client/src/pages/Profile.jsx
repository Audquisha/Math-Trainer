import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { requestProfile } from '../api/profile'
import { requestPractice } from '../api/practice'
import RankBadge from '../components/ui/RankBadge'
import { rankInfo } from '../utils/rank'
import { requestClasses } from '../api/classes'
import Button from '../components/ui/Button'
import { TextField } from '../components/ui/FormFields'
import useTopics from '../hooks/useTopics'

const show = (value, suffix = '') => (value == null ? '-' : `${Number(value.toFixed(1))}${suffix}`)

function Stat({ label, value }) {
  return (
    <div className="flex flex-col gap-1 px-2 py-4">
      <dd className="text-2xl font-medium text-heading">{value}</dd>
      <dt className="text-xs uppercase tracking-wider">{label}</dt>
    </div>
  )
}

function TopicRank({ topic }) {
  const rank = rankInfo(topic.rank)
  return (
    <li className={`flex items-center gap-3 rounded-lg border border-border px-3 py-2 text-left ${topic.unlocked ? '' : 'opacity-50'}`}>
      <RankBadge rank={rank} className="size-8 shrink-0" />
      <span className="flex-1 text-heading">{topic.label}</span>
      <span className="text-sm">{topic.unlocked ? rank.label : `Unlocks at ${rankInfo(topic.minRank).label}`}</span>
    </li>
  )
}

export default function Profile() {
  const { topics } = useTopics()
  const rankedTopics = topics?.filter((topic) => topic.id !== 'mixed')
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const rank = rankInfo(profile?.rank)
  const [classCode, setClassCode] = useState('')
  const [joinError, setJoinError] = useState('')
  const [joinMessage, setJoinMessage] = useState('')

  useEffect(() => {
    if (!sessionStorage.getItem('accessToken')) {
      navigate('/login', { replace: true })
      return
    }
    const controller = new AbortController()
    Promise.all([
      requestProfile('get', '', undefined, controller.signal),
      requestPractice('get', '/stats', undefined, controller.signal),
    ])
      .then(([profileData, statsData]) => {
        setProfile(profileData)
        setStats(statsData)
      })
      .catch((err) => {
        if (err.response?.status === 401) {
          sessionStorage.removeItem('accessToken')
          navigate('/login', { replace: true })
        } else if (err.code !== 'ERR_CANCELED') {
          setError(err.response?.data?.message || 'Unable to load your profile.')
        }
      })
    return () => controller.abort()
  }, [navigate])


  const joinClass = async (e) => {
    e.preventDefault()
    setJoinMessage('')
    if (classCode == '') {
      setJoinError('Class Code is Required!')
      return
    }

    try {
      await requestClasses('post', 'classes/join', { classCode })
      setClassCode('')
      setJoinError('')
      setJoinMessage('You joined the class!')
    } catch (err) {
      setJoinError(err.response?.data?.message || 'Unable to join the class.')
    }
  }


  return (
    <main className="mx-auto max-w-[1126px] p-5 text-center">
      <h1 className="mb-6 text-4xl">Profile</h1>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!error && !profile && <p>Profile Loading...</p>}
      {!error && profile && (
        <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-border shadow-sm">
          <div className="h-20 bg-accent/15" />
          <div className="-mt-12 flex flex-col items-center gap-2 px-6 pb-6">
            <RankBadge rank={rank} className="size-24" />
            <h2 className="text-2xl">{profile.firstName} {profile.lastName}</h2>
            <p>@{profile.username}</p>
            <div className="flex gap-2 text-sm">
              <span className="rounded-full bg-accent/15 px-3 py-0.5 capitalize text-accent">{profile.role}</span>
              <span className="rounded-full border border-border px-3 py-0.5">{rank.label}</span>
            </div>
          </div>
          <dl className="grid grid-cols-3 divide-x divide-border border-t border-border">
            <Stat label="Attempts" value={stats.attempts} />
            <Stat label="Avg accuracy" value={show(stats.averageAccuracy, '%')} />
            <Stat label="Best" value={show(stats.bestAccuracy, '%')} />
          </dl>
        </section>
      )}
      {!error && profile && rankedTopics && (
        <section aria-labelledby="topic-ranks" className="mx-auto mt-8 max-w-md">
          <h2 id="topic-ranks" className="mb-3 text-xl">Topic ranks</h2>
          <ul className="flex flex-col gap-2">
            {rankedTopics.map((topic) => <TopicRank key={topic.id} topic={topic} />)}
          </ul>
        </section>
      )}
      {profile && profile.role === 'student' && (
        <form noValidate onSubmit={joinClass} className="mx-auto mt-8 flex max-w-xs flex-col gap-2.5">
          <TextField
            label="Class Code"
            value={classCode}
            onChange={(e) => setClassCode(e.target.value)}
            error={joinError}
          />
          {joinMessage && <p role="status" className="text-success">{joinMessage}</p>}
          <Button type="submit">Join class</Button>
        </form>
      )}
    </main>
  )
}
