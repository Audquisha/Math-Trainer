import Button from '../ui/Button'
import { rankInfo } from '../../utils/rank'

export default function TopicPicker({ topics, value, onChange, disableLocked = false }) {
  return (
    <div role="group" aria-label="Topic" className="mx-auto flex w-full max-w-xs flex-col gap-2">
      {topics.map((topic) => {
        const selected = topic.id === value
        const locked = disableLocked && !topic.unlocked
        return (
          <Button
            key={topic.id}
            aria-pressed={selected}
            disabled={locked}
            title={locked ? `Unlocks at ${rankInfo(topic.minRank).label}` : undefined}
            className={`w-full ${selected ? 'border-accent' : ''}`}
            onClick={() => onChange(topic.id)}
          >
            <span aria-hidden="true" className="mr-1.5 text-accent">{topic.symbol}</span>
            {topic.label}
            {locked && <span className="ml-1.5 text-xs">(unlocks at {rankInfo(topic.minRank).short})</span>}
          </Button>
        )
      })}
    </div>
  )
}
