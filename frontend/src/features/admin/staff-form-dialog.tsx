import { zodResolver } from '@hookform/resolvers/zod';
import { ROLE_LABELS, UserRole, fullName, type UserDto } from '@hypoxy/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { usersApi } from '@/api/users';
import { FormDialog } from '@/components/common/form-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { getErrorMessage } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { useSpecializationsQuery } from './queries';
import {
  staffSchema,
  toCreateStaffInput,
  toStaffFormValues,
  type StaffFormOutput,
  type StaffFormValues,
} from './staff-schema';

const ROLE_OPTIONS = [
  { value: UserRole.Doctor, label: ROLE_LABELS.doctor },
  { value: UserRole.Admin, label: ROLE_LABELS.admin },
];

export function StaffFormDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: UserDto | null;
}) {
  const isEdit = Boolean(user);
  const queryClient = useQueryClient();
  const specializations = useSpecializationsQuery();
  const form = useForm<StaffFormValues, unknown, StaffFormOutput>({
    resolver: zodResolver(staffSchema),
    defaultValues: toStaffFormValues(user),
    mode: 'onTouched',
  });
  const { register, control, handleSubmit, reset, formState } = form;
  const role = useWatch({ control, name: 'role' });

  useEffect(() => {
    if (open) reset(toStaffFormValues(user));
  }, [open, user, reset]);

  const save = useMutation({
    mutationFn: (values: StaffFormOutput) => {
      const input = toCreateStaffInput(values);
      if (user) {
        return usersApi.update(user.id, {
          firstName: input.firstName,
          lastName: input.lastName,
          email: input.email,
          specializationId: input.specializationId,
        });
      }
      return usersApi.create(input);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.staffAll });
      toast.success(isEdit ? 'Changes saved' : `${fullName(saved)} can now sign in`);
      reset(toStaffFormValues(saved));
      onOpenChange(false);
    },
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) save.reset();
        onOpenChange(next);
      }}
      isDirty={formState.isDirty && !save.isSuccess}
      title={isEdit ? 'Edit staff member' : 'Add staff member'}
      description={isEdit ? undefined : 'They sign in with the Google account of this email.'}
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          void handleSubmit((values) => {
            save.mutate(values);
          })(event);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="First name"
            autoComplete="given-name"
            error={formState.errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            label="Last name"
            autoComplete="family-name"
            error={formState.errors.lastName?.message}
            {...register('lastName')}
          />
        </div>
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          error={formState.errors.email?.message}
          {...register('email')}
        />
        {!isEdit ? (
          <Controller
            control={control}
            name="role"
            render={({ field, fieldState }) => (
              <Select
                label="Role"
                options={ROLE_OPTIONS}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value ?? UserRole.Doctor);
                }}
                error={fieldState.error?.message}
              />
            )}
          />
        ) : null}
        {role === UserRole.Doctor ? (
          <Controller
            control={control}
            name="specializationId"
            render={({ field }) => (
              <Select
                label="Specialization"
                options={[
                  { value: '', label: 'None' },
                  ...(specializations.data ?? []).map((item) => ({
                    value: item.id,
                    label: item.name,
                  })),
                ]}
                value={field.value}
                onValueChange={(value) => {
                  field.onChange(value ?? '');
                }}
                supportingText={
                  specializations.data?.length === 0 ? 'Add specializations in Settings' : undefined
                }
              />
            )}
          />
        ) : null}

        {save.isError ? (
          <Alert variant="destructive">
            <AlertDescription>{getErrorMessage(save.error)}</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onOpenChange(false);
            }}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <Spinner data-icon="inline-start" /> : null}
            {isEdit ? 'Save changes' : 'Add'}
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
