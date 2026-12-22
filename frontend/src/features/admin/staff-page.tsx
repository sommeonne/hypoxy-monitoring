import { Add01Icon, Stethoscope02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ROLE_LABELS, UserRole, fullName, type StaffRole, type UserDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { usersApi } from '@/api/users';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Page, PageHeader } from '@/components/common/page';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable, type ColumnDef } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRequiredAuth } from '@/hooks/use-auth';
import { getErrorMessage } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { PersonCell } from '@/features/patients/patient-avatar';
import { useStaffQuery } from './queries';
import { RowActions } from './row-actions';
import { StaffFormDialog } from './staff-form-dialog';

type RoleFilter = StaffRole | 'all';

export function StaffPage() {
  const { user: me } = useRequiredAuth();
  const queryClient = useQueryClient();
  const staff = useStaffQuery();
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<UserDto | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<UserDto | null>(null);

  const remove = useMutation({
    mutationFn: (user: UserDto) => usersApi.remove(user.id),
    onSuccess: async (_, user) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staffAll });
      setDeleting(null);
      toast.success(`${fullName(user)} removed`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (staff.data ?? [])
      .filter((user) => roleFilter === 'all' || user.role === roleFilter)
      .filter((user) => !needle || `${fullName(user)} ${user.email}`.toLowerCase().includes(needle))
      .sort((a, b) => a.lastName.localeCompare(b.lastName));
  }, [staff.data, roleFilter, query]);

  const counts = useMemo(() => {
    const list = staff.data ?? [];
    return {
      all: list.length,
      doctor: list.filter((u) => u.role === UserRole.Doctor).length,
      admin: list.filter((u) => u.role === UserRole.Admin).length,
    };
  }, [staff.data]);

  const openForm = (user: UserDto | null) => {
    setEditing(user);
    setFormOpen(true);
  };

  const actions = (user: UserDto) => (
    <RowActions
      label={fullName(user)}
      onEdit={() => {
        openForm(user);
      }}
      onDelete={() => {
        setDeleting(user);
      }}
      deleteDisabledReason={user.id === me.sub ? 'You cannot delete your own account' : undefined}
    />
  );

  const columns: ColumnDef<UserDto>[] = [
    {
      id: 'name',
      header: 'Name',
      cell: (u) => <PersonCell person={u} secondary={u.email} />,
    },
    {
      id: 'role',
      header: 'Role',
      cell: (u) => (
        <Badge variant={u.role === UserRole.Admin ? 'info' : 'secondary'}>
          {ROLE_LABELS[u.role]}
        </Badge>
      ),
    },
    {
      id: 'specialization',
      header: 'Specialization',
      cell: (u) => u.specialization?.name ?? '—',
      hideBelow: 'md',
    },
    { id: 'created', header: 'Added', cell: (u) => formatDate(u.createdAt), hideBelow: 'lg' },
    { id: 'actions', header: '', cell: actions, width: '3.5rem', cellClassName: 'text-right' },
  ];

  return (
    <Page>
      <PageHeader
        title="Staff"
        description="Doctors and administrators who can sign in."
        actions={
          <Button
            onClick={() => {
              openForm(null);
            }}
          >
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} data-icon="inline-start" />
            Add staff member
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={roleFilter}
          onValueChange={(value: RoleFilter) => {
            setRoleFilter(value);
          }}
        >
          <TabsList>
            <TabsTrigger value="all">All {counts.all}</TabsTrigger>
            <TabsTrigger value={UserRole.Doctor}>Doctors {counts.doctor}</TabsTrigger>
            <TabsTrigger value={UserRole.Admin}>Admins {counts.admin}</TabsTrigger>
          </TabsList>
        </Tabs>
        <Input
          searchIcon
          aria-label="Search staff"
          placeholder="Search by name or email"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          onClear={() => {
            setQuery('');
          }}
          containerClassName="w-full sm:max-w-xs"
        />
      </div>

      {staff.isPending ? (
        <ListSkeleton />
      ) : staff.isError ? (
        <ErrorState
          error={staff.error}
          title="Could not load staff"
          onRetry={() => void staff.refetch()}
        />
      ) : counts.all === 0 ? (
        <EmptyState
          icon={Stethoscope02Icon}
          title="No staff yet"
          description="Add the doctors of your clinic."
        />
      ) : (
        <DataTable
          aria-label="Staff"
          columns={columns}
          data={rows}
          keyExtractor={(u) => u.id}
          emptyMessage="Nobody matches the search."
          mobileCard={(u) => (
            <Card size="sm" className="flex-row items-center gap-2 px-3">
              <PersonCell
                person={u}
                secondary={`${ROLE_LABELS[u.role]}${u.specialization ? ` · ${u.specialization.name}` : ''}`}
                className="flex-1"
              />
              {actions(u)}
            </Card>
          )}
        />
      )}

      <StaffFormDialog open={formOpen} onOpenChange={setFormOpen} user={editing} />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={`Remove ${deleting ? fullName(deleting) : ''}?`}
        description="They can no longer sign in. Their past sessions stay in the records."
        confirmLabel="Remove"
        destructive
        pending={remove.isPending}
        onConfirm={() => {
          if (deleting) remove.mutate(deleting);
        }}
      />
    </Page>
  );
}
