import * as React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { emailSchema } from '@/lib/validation';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';

const forgotSchema = z.object({ email: emailSchema });
type ForgotValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  const [submitted, setSubmitted] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
  });

  const onSubmit = async (values: ForgotValues) => {
    const appUrl = import.meta.env.VITE_APP_URL ?? window.location.origin;
    await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${appUrl}/reset-password`,
    });
    // Always show the same success message whether or not the email exists
    setSubmitted(true);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-lg border border-border bg-surface p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-text">Reset your password</h1>
        {submitted ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-text-muted" role="status">
              If an account exists for that email, we&apos;ve sent password reset instructions.
            </p>
            <Link to="/login" className="inline-block">
              <Button variant="secondary">Back to login</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <Label htmlFor="forgot-email">Email</Label>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                className="mt-1"
                aria-describedby={errors.email ? 'forgot-email-err' : undefined}
                {...register('email')}
              />
              {errors.email && (
                <p id="forgot-email-err" className="mt-1 text-xs text-danger">
                  {errors.email.message}
                </p>
              )}
            </div>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send reset link'}
            </Button>
            <div className="text-center">
              <Link to="/login" className="text-sm font-medium text-primary-dark hover:underline">
                Back to login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
