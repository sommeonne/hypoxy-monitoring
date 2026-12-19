import { Add01Icon, Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode, type SyntheticEvent } from 'react';
import toast from 'react-hot-toast';
import { groupsApi } from '@/api/patients';
import { specializationsApi } from '@/api/users';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { Page, PageHeader } from '@/components/common/page';
import { ErrorState, ListSkeleton } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useGroupsQuery } from '@/features/patients/queries';
import { useSpecializationsQuery } from './queries';

interface Item {
  id: string;
  label: string;
}

interface CatalogCardProps {
  title: string;
  description: string;
  inputLabel: string;
  inputMode?: 'text' | 'numeric';
  items: readonly Item[] | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  validate: (value: string) => string | null;
  onAdd: (value: string) => Promise<unknown>;
  onRemove: (item: Item) => Promise<unknown>;
  removeWarning: string;
  emptyText: ReactNode;
}

function CatalogCard({
  title,
  description,
  inputLabel,
  inputMode = 'text',
  items,
  loading,
  error,
  onRetry,
  validate,
  onAdd,
  onRemove,
  removeWarning,
  emptyText,
}: CatalogCardProps) {
  const [value, setValue] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Item | null>(null);

  const add = useMutation({
    mutationFn: onAdd,
    onSuccess: () => {
      setValue('');
      toast.success(`${inputLabel} added`);
    },
    onError: (err) => {
      setFieldError(getErrorMessage(err));
    },
  });
  const remove = useMutation({
    mutationFn: onRemove,
    onSuccess: () => {
      setRemoving(null);
      toast.success(`${inputLabel} deleted`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const submit = (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = validate(value.trim());
    setFieldError(problem);
    if (!problem) add.mutate(value.trim());
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form noValidate onSubmit={submit} className="flex items-start gap-2">
          <Input
            label={`New ${inputLabel.toLowerCase()}`}
            inputMode={inputMode}
            value={value}
            error={fieldError ?? undefined}
            onChange={(event) => {
              setValue(event.target.value);
              if (fieldError) setFieldError(null);
            }}
            containerClassName="flex-1"
          />
          <Button
            type="submit"
            className="mt-[5px]"
            disabled={add.isPending}
            aria-label={`Add ${inputLabel.toLowerCase()}`}
          >
            {add.isPending ? <Spinner /> : <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />}
            <span className="hidden sm:inline">Add</span>
          </Button>
        </form>
        {loading ? (
          <ListSkeleton rows={3} />
        ) : error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : !items?.length ? (
          <p className="text-muted-foreground text-xs">{emptyText}</p>
        ) : (
          <ul className="divide-border-light ring-border-light divide-y rounded-md ring-1">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 py-1.5 pr-1.5 pl-3 text-xs"
              >
                <span className="font-semibold">{item.label}</span>
                <Button
                  variant="destructive-ghost"
                  size="icon-sm"
                  aria-label={`Delete ${item.label}`}
                  onClick={() => {
                    setRemoving(item);
                  }}
                >
                  <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={`Delete ${removing?.label ?? ''}?`}
        description={removeWarning}
        confirmLabel="Delete"
        destructive
        pending={remove.isPending}
        onConfirm={() => {
          if (removing) remove.mutate(removing);
        }}
      />
    </Card>
  );
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const specializations = useSpecializationsQuery();
  const groups = useGroupsQuery();

  return (
    <Page>
      <PageHeader title="Settings" description="Lists the rest of the app uses." />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <CatalogCard
          title="Specializations"
          description="Shown on doctor profiles and in the patient cabinet."
          inputLabel="Specialization"
          items={specializations.data?.map((item) => ({ id: item.id, label: item.name }))}
          loading={specializations.isPending}
          error={specializations.error}
          onRetry={() => void specializations.refetch()}
          validate={(value) => {
            if (!value) return 'Enter a name';
            if (value.length > 80) return 'Use at most 80 characters';
            const exists = specializations.data?.some(
              (item) => item.name.toLowerCase() === value.toLowerCase(),
            );
            return exists ? 'This specialization already exists' : null;
          }}
          onAdd={async (name) => {
            await specializationsApi.create({ name });
            await queryClient.invalidateQueries({ queryKey: queryKeys.specializations });
          }}
          onRemove={async (item) => {
            await specializationsApi.remove(item.id);
            await queryClient.invalidateQueries({ queryKey: queryKeys.specializations });
            await queryClient.invalidateQueries({ queryKey: queryKeys.staffAll });
          }}
          removeWarning="Doctors with this specialization keep their accounts and lose the label."
          emptyText="No specializations yet."
        />
        <CatalogCard
          title="Patient groups"
          description="Doctors put patients in numbered groups for training plans."
          inputLabel="Group"
          inputMode="numeric"
          items={groups.data?.map((group) => ({
            id: group.id,
            label: `Group ${String(group.number)}`,
          }))}
          loading={groups.isPending}
          error={groups.error}
          onRetry={() => void groups.refetch()}
          validate={(value) => {
            const number = Number(value);
            if (!value || !Number.isInteger(number) || number < 1 || number > 999)
              return 'Enter a whole number from 1 to 999';
            return groups.data?.some((group) => group.number === number)
              ? 'This group already exists'
              : null;
          }}
          onAdd={async (value) => {
            await groupsApi.create({ number: Number(value) });
            await queryClient.invalidateQueries({ queryKey: queryKeys.groups });
          }}
          onRemove={async (item) => {
            await groupsApi.remove(item.id);
            await queryClient.invalidateQueries({ queryKey: queryKeys.groups });
            await queryClient.invalidateQueries({ queryKey: queryKeys.patientsAll });
          }}
          removeWarning="Patients in this group stay, without a group."
          emptyText="No groups yet."
        />
      </div>
    </Page>
  );
}
