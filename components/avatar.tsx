import { cn } from '@/lib/utils';
import type { Member } from '@/lib/types';

export const initial = (name: string) => ([...name.trim()][0] ?? '?').toUpperCase();

/** An initial in a circle, with a ring that fills up as they swipe. */
export function Avatar({ member, homes, size = 30, className }: { member: Member; homes: number; size?: number; className?: string }) {
  const done = homes ? Math.min(1, member.voted / homes) : 0;
  const radius = size / 2 - 1.25;
  const length = 2 * Math.PI * radius;
  return (
    <span className={cn('relative grid shrink-0 place-items-center rounded-full bg-muted font-semibold', className)} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial(member.name)}
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--brand)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={`${done * length} ${length}`}
          opacity={done ? 1 : 0}
          style={{ transition: 'stroke-dasharray .4s var(--soft)' }}
        />
      </svg>
    </span>
  );
}
