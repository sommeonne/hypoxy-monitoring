import { Add01Icon, UserAdd01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { ageOn, fullName, hasBaselineVitals, type PatientDto } from '@hypoxy/contracts';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { Page, PageHeader } from '@/components/common/page';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DataTable, type ColumnDef } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { pluralize } from '@/lib/format';
import { ActiveSessionBanner } from '@/features/sessions/active-session-banner';
import { PatientFormDialog } from './patient-form-dialog';
import { PersonCell } from './patient-avatar';
import { filterPatients, sortPatients } from './patient-filter';
import { useGroupsQuery, usePatientsQuery } from './queries';

export function PatientsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const query = params.get('q') ?? '';
  const groupId = params.get('group');

  const patients = usePatientsQuery();
  const groups = useGroupsQuery();

  const visible = useMemo(
    () => sortPatients(filterPatients(patients.data ?? [], { query, groupId })),
    [patients.data, query, groupId],
  );

  const updateParam = (key: string, value: string | null) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  };

  const groupLabel = (patient: PatientDto) =>
    patient.group ? (
      <Badge variant="secondary">Group {patient.group.number}</Badge>
    ) : (
      <span className="text-muted-foreground">—</span>
    );

  const columns: ColumnDef<PatientDto>[] = [
    {
      id: 'name',
      header: 'Patient',
      cell: (p) => (
        <div className="flex items-center gap-2">
          <PersonCell person={p} secondary={p.email} />
          <NoBaselineBadge patient={p} />
        </div>
      ),
    },
    {
      id: 'card',
      header: 'Card',
      cell: (p) => <span className="font-semibold tabular-nums">{p.cardNumber}</span>,
    },
    { id: 'age', header: 'Age', cell: (p) => ageOn(p.dateOfBirth), hideBelow: 'lg' },
    { id: 'gender', header: 'Gender', cell: (p) => p.gender, hideBelow: 'lg' },
    { id: 'group', header: 'Group', cell: groupLabel },
    {
      id: 'phone',
      header: 'Phone',
      cell: (p) => <span className="tabular-nums">{p.phone}</span>,
      hideBelow: 'lg',
    },
  ];

  const total = patients.data?.length ?? 0;
  const filtered = Boolean(query || groupId);

  return (
    <Page>
      <PageHeader
        title="Patients"
        description={
          patients.data ? pluralize(total, 'patient') : 'Your patients and their sessions'
        }
        actions={
          <Button
            onClick={() => {
              setFormOpen(true);
            }}
          >
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} data-icon="inline-start" />
            Add patient
          </Button>
        }
      />

      <ActiveSessionBanner />

      {total > 0 ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Input
            searchIcon
            placeholder="Search by name, card, email or phone"
            aria-label="Search patients"
            value={query}
            onChange={(event) => {
              updateParam('q', event.target.value);
            }}
            onClear={() => {
              updateParam('q', null);
            }}
            containerClassName="w-full sm:max-w-sm"
          />
          <Select
            aria-label="Filter by group"
            className="sm:w-48"
            value={groupId ?? ''}
            onValueChange={(value) => {
              updateParam('group', value);
            }}
            options={[
              { value: '', label: 'All groups' },
              ...(groups.data ?? []).map((group) => ({
                value: group.id,
                label: `Group ${String(group.number)}`,
              })),
            ]}
          />
        </div>
      ) : null}

      {patients.isPending ? (
        <ListSkeleton />
      ) : patients.isError ? (
        <ErrorState
          error={patients.error}
          title="Could not load patients"
          onRetry={() => void patients.refetch()}
        />
      ) : total === 0 ? (
        <EmptyState
          icon={UserAdd01Icon}
          title="No patients yet"
          description="Add a patient to start a monitored session. The patient gets a cabinet to follow their results."
          action={
            <Button
              onClick={() => {
                setFormOpen(true);
              }}
            >
              Add the first patient
            </Button>
          }
        />
      ) : (
        <DataTable
          aria-label="Patients"
          columns={columns}
          data={visible}
          keyExtractor={(p) => p.id}
          loading={patients.isFetching && !patients.isPending}
          onRowClick={(p) => {
            void navigate(`/patients/${p.id}`);
          }}
          emptyMessage={filtered ? 'No patients match the search.' : 'No patients.'}
          mobileCard={(p) => (
            <Link to={`/patients/${p.id}`} aria-label={fullName(p)}>
              <Card size="sm" className="hover:ring-primary/50 gap-2 px-3 transition">
                <div className="flex items-center justify-between gap-2">
                  <PersonCell person={p} secondary={`Card ${p.cardNumber}`} />
                  <div className="flex shrink-0 items-center gap-1.5">
                    <NoBaselineBadge patient={p} />
                    {groupLabel(p)}
                  </div>
                </div>
                <div className="text-muted-foreground flex gap-3 text-[11px]">
                  <span>{ageOn(p.dateOfBirth)} years</span>
                  <span>{p.gender}</span>
                  <span className="tabular-nums">{p.phone}</span>
                </div>
              </Card>
            </Link>
          )}
        />
      )}

      <PatientFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </Page>
  );
}

/** New patients who registered by themselves have no resting vitals yet. */
function NoBaselineBadge({ patient }: { patient: PatientDto }) {
  return hasBaselineVitals(patient) ? null : (
    <Badge variant="warning" title="Add the baseline vitals before the first session">
      No baseline
    </Badge>
  );
}
