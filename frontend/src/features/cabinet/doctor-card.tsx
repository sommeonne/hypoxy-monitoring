import { Mail01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { fullName, initials, type DoctorProfileDto } from '@hypoxy/contracts';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ButtonAnchor } from '@/components/ui/button-link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function DoctorCard({
  doctor,
  loading,
  error,
}: {
  doctor: DoctorProfileDto | undefined;
  loading: boolean;
  error: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Your doctor</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-14" />
        ) : error || !doctor ? (
          <p className="text-muted-foreground text-xs">
            The doctor’s profile is not available right now.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Avatar size="lg">
              <AvatarFallback>{initials(fullName(doctor))}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="font-brand text-sm font-semibold">Dr. {fullName(doctor)}</p>
              <p className="text-muted-foreground text-xs">
                {doctor.specialization ?? 'Physician'}
              </p>
            </div>
            <ButtonAnchor variant="outline" size="sm" href={`mailto:${doctor.email}`}>
              <HugeiconsIcon icon={Mail01Icon} strokeWidth={2} data-icon="inline-start" />
              Write
            </ButtonAnchor>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
