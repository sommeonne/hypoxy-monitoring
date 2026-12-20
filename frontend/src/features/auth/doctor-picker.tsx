import { UserIcon } from '@hugeicons/core-free-icons';
import type { DoctorOptionDto } from '@hypoxy/contracts';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/common/states';
import { PersonCell } from '@/features/patients/patient-avatar';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';

/** Radio cards: one per doctor, with the specialization under the name. */
export function DoctorPicker({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (doctorId: string) => void;
  error?: string;
}) {
  const doctors = useQuery({
    queryKey: queryKeys.registrationDoctors,
    queryFn: authApi.registrationDoctors,
  });

  if (doctors.isPending) return <ListSkeleton rows={3} />;
  if (doctors.isError) {
    return (
      <ErrorState
        error={doctors.error}
        title="Could not load the doctors"
        onRetry={() => void doctors.refetch()}
      />
    );
  }
  if (doctors.data.length === 0) {
    return (
      <EmptyState
        icon={UserIcon}
        title="No doctors yet"
        description="The clinic has not added any doctors. Try again later."
      />
    );
  }

  return (
    <fieldset className="space-y-2" aria-describedby={error ? 'doctor-error' : undefined}>
      <legend className="text-muted-foreground mb-3 text-xs leading-5">
        The doctor runs your sessions and sees your results.
      </legend>
      <div className="grid max-h-80 gap-2 overflow-y-auto p-0.5 sm:grid-cols-2">
        {doctors.data.map((doctor: DoctorOptionDto) => (
          <label
            key={doctor.id}
            className={cn(
              'ring-border-light hover:ring-primary has-focus-visible:ring-ring flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 ring-1 transition',
              'has-checked:bg-state-primary-hover has-checked:ring-primary has-checked:ring-2',
              error && 'ring-destructive/60',
            )}
          >
            <input
              type="radio"
              name="doctorId"
              value={doctor.id}
              checked={value === doctor.id}
              onChange={() => {
                onChange(doctor.id);
              }}
              className="sr-only"
            />
            <PersonCell person={doctor} secondary={doctor.specialization ?? 'General practice'} />
          </label>
        ))}
      </div>
      {error ? (
        <p id="doctor-error" role="alert" className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
