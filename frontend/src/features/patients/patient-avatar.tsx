import { fullName, initials } from '@hypoxy/contracts';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

export function PersonCell({
  person,
  secondary,
  className,
}: {
  person: { firstName: string; lastName: string };
  secondary?: string | null;
  className?: string;
}) {
  const name = fullName(person);
  return (
    <span className={cn('flex min-w-0 items-center gap-3', className)}>
      <Avatar>
        <AvatarFallback>{initials(name)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0">
        <span className="block truncate text-xs font-semibold">{name}</span>
        {secondary ? (
          <span className="text-muted-foreground block truncate text-[11px]">{secondary}</span>
        ) : null}
      </span>
    </span>
  );
}
