import * as React from 'react';
import * as Tabs from '@radix-ui/react-tabs';
import * as Switch from '@radix-ui/react-switch';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Bell, BookOpen, Database, Palette, Pencil, Save, UserRound } from 'lucide-react';
import { userSettingsSchema } from '@/lib/validation';
import { getBrowserTimezone } from '@/lib/datetime';
import { getUserErrorMessage } from '@/lib/errors';
import { useToast } from '@/components/feedback/ToastProvider';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { PageHeader } from '@/components/data-display/PageHeader';
import { SectionCard } from '@/components/data-display/SectionCard';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { useSession } from '@/features/auth/useSession';
import { useProfile, useUpdateSettings, useUserSettings } from './hooks';

type SettingsFormValues = z.infer<typeof userSettingsSchema>;

export function SettingsPage() {
  const { user } = useSession();
  const { data: settings, isLoading: settingsLoading } = useUserSettings();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const updateMutation = useUpdateSettings();
  const { pushToast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [editingProfile, setEditingProfile] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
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

  const displayName =
    watch('display_name') || profile?.display_name || user?.email?.split('@')[0] || 'Learner';
  const workloadMode = watch('workload_mode') ?? 'standard';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'U';

  const onSubmit = async (values: SettingsFormValues) => {
    setServerError(null);
    try {
      await updateMutation.mutateAsync(values);
      setEditingProfile(false);
      pushToast({ title: 'Settings saved', variant: 'success' });
    } catch (err) {
      setServerError(getUserErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Manage your account, study preferences and app settings"
      />

      {serverError && (
        <div
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-bg p-3 text-sm text-danger"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Tabs.Root defaultValue="account" className="space-y-5">
          {/* Warm Pill Tabs */}
          <Tabs.List className="flex flex-wrap gap-2">
            <Tabs.Trigger
              value="account"
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-2 text-sm font-medium text-text-secondary transition-colors data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary-fg"
            >
              <UserRound className="h-4 w-4" strokeWidth={1.8} />
              Account
            </Tabs.Trigger>
            <Tabs.Trigger
              value="study"
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-2 text-sm font-medium text-text-secondary transition-colors data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary-fg"
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.8} />
              Study
            </Tabs.Trigger>
            <Tabs.Trigger
              value="reminder"
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-2 text-sm font-medium text-text-secondary transition-colors data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary-fg"
            >
              <Bell className="h-4 w-4" strokeWidth={1.8} />
              Reminder
            </Tabs.Trigger>
            <Tabs.Trigger
              value="appearance"
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-2 text-sm font-medium text-text-secondary transition-colors data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary-fg"
            >
              <Palette className="h-4 w-4" strokeWidth={1.8} />
              Appearance
            </Tabs.Trigger>
            <Tabs.Trigger
              value="data"
              className="inline-flex items-center gap-2 rounded-sm border border-border bg-surface px-4 py-2 text-sm font-medium text-text-secondary transition-colors data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary-fg"
            >
              <Database className="h-4 w-4" strokeWidth={1.8} />
              Data
            </Tabs.Trigger>
          </Tabs.List>

          {/* Account Tab */}
          <Tabs.Content value="account" className="grid gap-6 lg:grid-cols-2">
            <SectionCard title="Profile">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary-light text-xl font-bold text-primary-dark">
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[16px] font-semibold text-heading">{displayName}</p>
                    <p className="truncate text-xs text-text-secondary">{user?.email}</p>
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setEditingProfile((v) => !v)}>
                  <Pencil className="h-3.5 w-3.5" strokeWidth={1.8} />
                  Edit Profile
                </Button>
              </div>

              {editingProfile && (
                <div className="mt-5 space-y-3 border-t border-border-light pt-4">
                  <div>
                    <Label htmlFor="settings-name">Display name</Label>
                    <Input id="settings-name" className="mt-1.5" {...register('display_name')} />
                    {errors.display_name && (
                      <p className="mt-1 text-xs text-danger">{errors.display_name.message}</p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSubmitting || updateMutation.isPending}
                  >
                    <Save className="h-3.5 w-3.5" strokeWidth={1.8} />
                    Save profile
                  </Button>
                </div>
              )}
            </SectionCard>

            <SectionCard title="Study Preferences">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <Label htmlFor="settings-max-new" className="font-normal text-text">
                    Daily New Questions
                  </Label>
                  <Input
                    id="settings-max-new"
                    type="number"
                    min={0}
                    max={100}
                    className="h-9 w-24 text-right"
                    {...register('max_new_per_day')}
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <Label htmlFor="settings-max-reviews" className="font-normal text-text">
                    Revision Limit per Day
                  </Label>
                  <Input
                    id="settings-max-reviews"
                    type="number"
                    min={0}
                    max={500}
                    className="h-9 w-24 text-right"
                    {...register('max_reviews_per_day')}
                  />
                </div>
                <div className="flex items-center justify-between gap-4 pt-1">
                  <Label htmlFor="bare-min-switch" className="font-normal text-text">
                    Bare Minimum Mode
                  </Label>
                  <Switch.Root
                    id="bare-min-switch"
                    checked={workloadMode === 'bare_minimum'}
                    onCheckedChange={(checked) =>
                      setValue('workload_mode', checked ? 'bare_minimum' : 'standard', {
                        shouldDirty: true,
                      })
                    }
                    className="relative h-6 w-11 rounded-full bg-border transition-colors data-[state=checked]:bg-primary"
                  >
                    <Switch.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-surface-elevated shadow transition-transform data-[state=checked]:translate-x-[22px]" />
                  </Switch.Root>
                </div>
              </div>
            </SectionCard>
          </Tabs.Content>

          {/* Study Tab */}
          <Tabs.Content value="study">
            <SectionCard
              title="Scheduling & Retention"
              subtitle="Fine-tune your FSRS target and default workload mode"
              className="max-w-xl"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="settings-mode">Default workload mode</Label>
                  <select
                    id="settings-mode"
                    className="mt-1.5 flex h-10 w-full rounded-sm border border-border bg-surface px-3 py-2 text-sm text-heading"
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
                    className="mt-1.5"
                    {...register('desired_retention')}
                  />
                  {errors.desired_retention && (
                    <p className="mt-1 text-xs text-danger">{errors.desired_retention.message}</p>
                  )}
                </div>
              </div>
            </SectionCard>
          </Tabs.Content>

          {/* Reminder / Timezone Tab */}
          <Tabs.Content value="reminder">
            <SectionCard
              title="Local Day & Timezone"
              subtitle="Streaks and due dates are computed using your IANA timezone"
              className="max-w-xl"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="settings-tz">Timezone (IANA)</Label>
                  <button
                    type="button"
                    onClick={() =>
                      setValue('timezone', getBrowserTimezone(), { shouldDirty: true })
                    }
                    className="text-xs font-medium text-primary-dark hover:underline"
                  >
                    Use browser timezone
                  </button>
                </div>
                <Input id="settings-tz" className="mt-1.5" {...register('timezone')} />
                {errors.timezone && (
                  <p className="mt-1 text-xs text-danger">{errors.timezone.message}</p>
                )}
              </div>
            </SectionCard>
          </Tabs.Content>

          {/* Appearance Tab */}
          <Tabs.Content value="appearance">
            <SectionCard title="Appearance" subtitle="Theme preferences" className="max-w-xl">
              <div className="flex items-center justify-between rounded-sm border border-border bg-bg p-3">
                <div>
                  <p className="text-sm font-medium text-heading">Warm Ivory Theme</p>
                  <p className="text-xs text-text-secondary">
                    Warm cream surfaces with saffron highlights and forest green completion states.
                  </p>
                </div>
                <span className="rounded-full bg-primary-light px-2.5 py-0.5 text-xs font-semibold text-primary-dark">
                  Active
                </span>
              </div>
            </SectionCard>
          </Tabs.Content>

          {/* Data Tab */}
          <Tabs.Content value="data">
            <SectionCard
              title="Roadmaps & Data"
              subtitle="Import problem lists or manage your existing roadmaps"
              className="max-w-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-text-secondary">
                  Your roadmaps, notes, and review history are isolated to your account.
                </p>
                <Link to="/app/roadmaps/new">
                  <Button variant="secondary" size="sm">
                    Import roadmap
                  </Button>
                </Link>
              </div>
            </SectionCard>
          </Tabs.Content>

          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting || updateMutation.isPending}>
              <Save className="h-4 w-4" strokeWidth={1.8} />
              {updateMutation.isPending ? 'Saving...' : 'Save changes'}
            </Button>
          </div>
        </Tabs.Root>
      </form>
    </div>
  );
}
