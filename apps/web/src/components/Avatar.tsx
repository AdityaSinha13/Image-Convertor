import type { UserView } from '@pixelvolt/shared';
import { cn } from '@/lib/cn';

/** The person's picture, or their initials. */
export function Avatar({ user, className }: { user: UserView; className?: string }) {
  const words = user.fullName.split(' ').filter(Boolean);
  const initials = [words[0], words.length > 1 ? words.at(-1)! : ''].map((w) => [...w][0] ?? '').join('');
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-(image:--volt) text-[13px] font-semibold text-white uppercase select-none',
        className,
      )}
    >
      {user.avatar ? (
        <img src={`/api/v1/users/me/avatar?v=${user.avatar}`} alt="" className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}
