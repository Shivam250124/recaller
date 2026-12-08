import * as React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';
import { Textarea } from '@/components/forms/Textarea';
import { NotFoundPage } from '@/components/data-display/NotFoundPage';
import { PageSkeleton } from '@/components/feedback/Skeleton';
import { useToast } from '@/components/feedback/ToastProvider';
import { getUserErrorMessage } from '@/lib/errors';
import { useDeleteRoadmap, useRoadmapDetail, useUpdateRoadmapMeta } from './hooks';
import { createRoadmapSchema } from './schemas';

type EditValues = z.infer<typeof createRoadmapSchema>;

export function RoadmapEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: detail, isLoading } = useRoadmapDetail(id);
  const updateMutation = useUpdateRoadmapMeta(id ?? '');
  const deleteMutation = useDeleteRoadmap();
  const { pushToast } = useToast();
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditValues>({
    resolver: zodResolver(createRoadmapSchema),
  });

  React.useEffect(() => {
    if (detail?.roadmap) {
      reset({
        name: detail.roadmap.name,
        description: detail.roadmap.description ?? '',
      });
    }
  }, [detail, reset]);

  if (isLoading) return <PageSkeleton />;
  if (!detail) return <NotFoundPage />;

  const { roadmap } = detail;

  const onSubmit = async (values: EditValues) => {
    try {
      await updateMutation.mutateAsync({
        name: values.name,
        description: values.description || null,
      });
      pushToast({ title: 'Roadmap updated', variant: 'success' });
      navigate(`/app/roadmaps/${roadmap.id}`);
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const handleToggleArchive = async () => {
    try {
      await updateMutation.mutateAsync({ is_archived: !roadmap.is_archived });
      pushToast({
        title: roadmap.is_archived ? 'Roadmap restored' : 'Roadmap archived',
        variant: 'success',
      });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(roadmap.id);
      pushToast({ title: 'Roadmap deleted', variant: 'success' });
      navigate('/app/roadmaps', { replace: true });
    } catch (err) {
      pushToast({ title: getUserErrorMessage(err), variant: 'danger' });
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-bold text-text">Edit roadmap</h1>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-4 rounded-lg border border-border bg-surface p-6"
      >
        <div>
          <Label htmlFor="edit-rm-name">Name</Label>
          <Input id="edit-rm-name" className="mt-1" {...register('name')} />
          {errors.name && <p className="mt-1 text-xs text-danger">{errors.name.message}</p>}
        </div>

        <div>
          <Label htmlFor="edit-rm-desc">Description</Label>
          <Textarea id="edit-rm-desc" className="mt-1" {...register('description')} />
          {errors.description && (
            <p className="mt-1 text-xs text-danger">{errors.description.message}</p>
          )}
        </div>

        <div className="flex gap-3">
          <Button type="submit" disabled={updateMutation.isPending}>
            Save changes
          </Button>
          <Button variant="secondary" onClick={() => navigate(`/app/roadmaps/${roadmap.id}`)}>
            Cancel
          </Button>
        </div>
      </form>

      <div className="space-y-4 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-base font-semibold text-text">Archive or delete</h2>
        <p className="text-sm text-text-muted">
          Archiving stops new question suggestions while keeping your existing due reviews. Deleting
          removes the roadmap and its topics, while preserving your progress and review history.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={handleToggleArchive}>
            {roadmap.is_archived ? 'Unarchive roadmap' : 'Archive roadmap'}
          </Button>
          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <Button variant="danger" onClick={handleDelete} disabled={deleteMutation.isPending}>
                Confirm delete
              </Button>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete roadmap
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
