import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { userSettingsSchema } from '@/lib/validation';
import { getBrowserTimezone } from '@/lib/datetime';
import { getUserErrorMessage } from '@/lib/errors';
import { useToast } from '@/components/feedback/ToastProvider';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { useProfile, useUpdateSettings, useUserSettings } from './hooks';

type SettingsFormValues = z.infer<typeof userSettingsSchema>;

export function SettingsPage() {
  const { data: settings, isLoading: settingsLoading } = useUserSettings();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const updateMutation = useUpdateSettings();
  const { pushToast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(userSettingsSchema),
  });

  React.useEffect(() => {
    if (settings && profile) {
      reset({
        display_name: profile.display_name,
        timezone: settings.timezone,
        max_new_per_day: settings.max_new_per_day,
        max_reviews_per_day: settings.max_reviews_per_day,
        workload_mode: settings.workload_mode,
        desired_retention: Number(settings.desired_retention),
      });
    }
  }, [settings, profile, reset]);

  if (settingsLoading || profileLoading) {
    return <PageSkeleton />;
  }

  const onSubmit = async (values: SettingsFormValues) => {
    setServerError(null);
    try {
      await updateMutation.mutateAsync(values);
      pushToast({ title: 'Settings saved', variant: 'success' });
    } catch (err) {
      setServerError(getUserErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Settings</h1>
        <p className="mt-1 text-sm text-text-muted">
          Configure your timezone, daily queue caps, and FSRS retention target.
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
        >
          {serverError}
        </div>
      )}

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="max-w-xl space-y-5 rounded-lg border border-border bg-surface p-6"
        noValidate
      >
        <div>
          <Label htmlFor="settings-name">Display name</Label>
          <Input id="settings-name" className="mt-1" {...register('display_name')} />
          {errors.display_name && (
            <p className="mt-1 text-xs text-danger">{errors.display_name.message}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="settings-tz">Timezone (IANA)</Label>
            <button
              type="button"
              onClick={() => setValue('timezone', getBrowserTimezone(), { shouldDirty: true })}
              className="text-xs font-medium text-primary hover:underline"
            >
              Use browser timezone
            </button>
          </div>
          <Input id="settings-tz" className="mt-1" {...register('timezone')} />
          {errors.timezone && <p className="mt-1 text-xs text-danger">{errors.timezone.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="settings-max-new">Max new questions / day</Label>
            <Input
              id="settings-max-new"
              type="number"
              min={0}
              max={100}
              className="mt-1"
              {...register('max_new_per_day')}
            />
            {errors.max_new_per_day && (
              <p className="mt-1 text-xs text-danger">{errors.max_new_per_day.message}</p>
            )}
          </div>
          <div>
            <Label htmlFor="settings-max-reviews">Max reviews / day</Label>
            <Input
              id="settings-max-reviews"
              type="number"
              min={0}
              max={500}
              className="mt-1"
              {...register('max_reviews_per_day')}
            />
            {errors.max_reviews_per_day && (
              <p className="mt-1 text-xs text-danger">{errors.max_reviews_per_day.message}</p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="settings-mode">Default workload mode</Label>
            <select
              id="settings-mode"
              className="mt-1 flex h-10 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"
              {...register('workload_mode')}
            >
              <option value="standard">Standard</option>
              <option value="light">Light (50%)</option>
              <option value="bare_minimum">Bare Minimum</option>
            </select>
          </div>
          <div>
            <Label htmlFor="settings-retention">Desired retention (0.70 – 0.98)</Label>
            <Input
              id="settings-retention"
              type="number"
              step="0.01"
              min={0.7}
              max={0.98}
              className="mt-1"
              {...register('desired_retention')}
            />
            {errors.desired_retention && (
              <p className="mt-1 text-xs text-danger">{errors.desired_retention.message}</p>
            )}
          </div>
        </div>

        <Button type="submit" disabled={isSubmitting || updateMutation.isPending}>
          {updateMutation.isPending ? 'Saving...' : 'Save settings'}
        </Button>
      </form>
    </div>
  );
}
