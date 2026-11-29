import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

const DEFAULT_TOPIC = 'mixed'

export default function useSelectedTopic(topics) {
  const [params, setParams] = useSearchParams()
  const requested = params.get('topic')
  const topic = topics?.find(({ id }) => id === requested) ?? topics?.find(({ id }) => id === DEFAULT_TOPIC) ?? null
  const selectTopic = useCallback((id) => setParams({ topic: id }, { replace: true }), [setParams])
  return [topic, selectTopic]
}
