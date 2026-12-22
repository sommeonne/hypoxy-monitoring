import { UserRole } from '@hypoxy/contracts';
import type { ComponentProps } from 'react';
import { Link } from 'react-router';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { useRequiredAuth } from '@/hooks/use-auth';
import { Brand } from './brand';
import { LiveSessionLink } from './live-session-link';
import { HOME_BY_ROLE, NAV_BY_ROLE } from './nav-config';
import { NavMain } from './nav-main';

export function AppSidebar(props: ComponentProps<typeof Sidebar>) {
  const { user } = useRequiredAuth();
  const nav = NAV_BY_ROLE[user.role];

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="h-[60px] justify-center border-b border-border-light">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              className="hover:bg-state-primary-hover focus:bg-state-primary-focus py-1"
              render={<Link to={HOME_BY_ROLE[user.role]} aria-label="Hypoxy Monitor home" />}
            >
              <Brand />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain label={nav.label} items={nav.items} />
      </SidebarContent>
      {user.role === UserRole.Doctor ? (
        <SidebarFooter>
          <LiveSessionLink />
        </SidebarFooter>
      ) : null}
      <SidebarRail />
    </Sidebar>
  );
}
