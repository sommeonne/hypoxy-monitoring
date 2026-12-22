import { ArrowDown01Icon, LogoutSquare01Icon, UserAccountIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ROLE_LABELS, UserRole, fullName, initials } from '@hypoxy/contracts';
import { Link } from 'react-router';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useRequiredAuth } from '@/hooks/use-auth';
import { useSignOut } from '@/features/auth/use-sign-out';

export function UserNav() {
  const { user } = useRequiredAuth();
  const signOut = useSignOut();
  const name = fullName(user) || user.email;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="hover:bg-state-primary-hover flex cursor-pointer items-center gap-1 rounded-full p-0.5 transition-colors"
        aria-label="Account menu"
      >
        <Avatar size="default">
          <AvatarFallback>{initials(name)}</AvatarFallback>
        </Avatar>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={16}
          strokeWidth={2}
          className="text-muted-foreground"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="bottom" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
            <span className="text-foreground text-xs font-semibold">{name}</span>
            <span className="truncate font-normal">{user.email}</span>
            <span className="text-primary font-semibold">{ROLE_LABELS[user.role]}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {user.role === UserRole.Patient ? (
          <DropdownMenuItem className="cursor-pointer" render={<Link to="/me/profile" />}>
            <HugeiconsIcon icon={UserAccountIcon} size={16} strokeWidth={2} />
            My profile
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem className="cursor-pointer" onClick={signOut}>
          <HugeiconsIcon icon={LogoutSquare01Icon} size={16} strokeWidth={2} />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
