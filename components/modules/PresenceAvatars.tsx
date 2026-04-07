import type { PresenceUser } from '@/hooks/usePresence'

export function PresenceAvatars({ users }: { users: PresenceUser[] }) {
  if (users.length === 0) return null
  const visible = users.slice(0, 5)
  const extra   = users.length - 5

  return (
    <div className="flex items-center gap-1.5">
      <div className="flex -space-x-2">
        {visible.map((u) => (
          <div key={u.userId} title={u.userName}
            className="h-7 w-7 rounded-full bg-primary/10 border-2 border-white flex items-center justify-center text-[10px] font-semibold text-primary">
            {u.userName[0]?.toUpperCase()}
          </div>
        ))}
        {extra > 0 && (
          <div className="h-7 w-7 rounded-full bg-muted border-2 border-white flex items-center justify-center text-[10px] font-semibold text-muted-foreground">
            +{extra}
          </div>
        )}
      </div>
      <span className="text-xs text-muted-foreground">{users.length} online</span>
    </div>
  )
}
