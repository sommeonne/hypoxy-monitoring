import { UserGroupIcon } from '@hugeicons/core-free-icons';
import { UserRole, ageOn, fullName, type PatientDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { patientsApi } from '@/api/patients';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Page, PageHeader } from '@/components/common/page';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { Card } from '@/components/ui/card';
import { DataTable, type ColumnDef } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { getErrorMessage } from '@/lib/api-client';
import { pluralize } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { PersonCell } from '@/features/patients/patient-avatar';
import { filterPatients, sortPatients } from '@/features/patients/patient-filter';
import { usePatientsQuery } from '@/features/patients/queries';
import { useStaffQuery } from './queries';
import { RowActions } from './row-actions';

export function AdminPatientsPage() {
  const queryClient = useQueryClient();
  const patients = usePatientsQuery();
  const staff = useStaffQuery();
  const [query, setQuery] = useState('');
  const [deleting, setDeleting] = useState<PatientDto | null>(null);

  const doctorNames = useMemo(
    () =>
      new Map(
        (staff.data ?? [])
          .filter((u) => u.role === UserRole.Doctor)
          .map((u) => [u.id, fullName(u)]),
      ),
    [staff.data],
  );
  const rows = useMemo(
    () => sortPatients(filterPatients(patients.data ?? [], { query, groupId: null })),
    [patients.data, query],
  );

  const remove = useMutation({
    mutationFn: (patient: PatientDto) => patientsApi.remove(patient.id),
    onSuccess: async (_, patient) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.patientsAll });
      setDeleting(null);
      toast.success(`${fullName(patient)} deleted`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const doctorOf = (p: PatientDto) => doctorNames.get(p.doctorId) ?? '—';
  const actions = (p: PatientDto) => (
    <RowActions
      label={fullName(p)}
      onDelete={() => {
        setDeleting(p);
      }}
    />
  );

  const columns: ColumnDef<PatientDto>[] = [
    { id: 'name', header: 'Patient', cell: (p) => <PersonCell person={p} secondary={p.email} /> },
    {
      id: 'card',
      header: 'Card',
      cell: (p) => <span className="font-semibold">{p.cardNumber}</span>,
    },
    { id: 'doctor', header: 'Doctor', cell: doctorOf, hideBelow: 'md' },
    { id: 'age', header: 'Age', cell: (p) => ageOn(p.dateOfBirth), hideBelow: 'lg' },
    { id: 'actions', header: '', cell: actions, width: '3.5rem', cellClassName: 'text-right' },
  ];

  return (
    <Page>
      <PageHeader
        title="Patients"
        description={
          patients.data
            ? `${pluralize(patients.data.length, 'patient')} in the clinic`
            : 'All patients of the clinic'
        }
      />
      <Input
        searchIcon
        aria-label="Search patients"
        placeholder="Search by name, card, email or phone"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
        }}
        onClear={() => {
          setQuery('');
        }}
        containerClassName="w-full sm:max-w-sm"
      />
      {patients.isPending ? (
        <ListSkeleton />
      ) : patients.isError ? (
        <ErrorState
          error={patients.error}
          title="Could not load patients"
          onRetry={() => void patients.refetch()}
        />
      ) : patients.data.length === 0 ? (
        <EmptyState
          icon={UserGroupIcon}
          title="No patients yet"
          description="Doctors add their patients."
        />
      ) : (
        <DataTable
          aria-label="Patients"
          columns={columns}
          data={rows}
          keyExtractor={(p) => p.id}
          emptyMessage="No patients match the search."
          mobileCard={(p) => (
            <Card size="sm" className="flex-row items-center gap-2 px-3">
              <PersonCell
                person={p}
                secondary={`Card ${p.cardNumber} · ${doctorOf(p)}`}
                className="flex-1"
              />
              {actions(p)}
            </Card>
          )}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title={`Delete ${deleting ? fullName(deleting) : ''}?`}
        description="The patient card and the patient's sign-in are removed. Session records stay for the clinic's history."
        confirmLabel="Delete patient"
        destructive
        pending={remove.isPending}
        onConfirm={() => {
          if (deleting) remove.mutate(deleting);
        }}
      />
    </Page>
  );
}
