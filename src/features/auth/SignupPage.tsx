import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { displayNameSchema, emailSchema, passwordSchema } from '@/lib/validation';
import { Button } from '@/components/forms/Button';
import { Input } from '@/components/forms/Input';
import { Label } from '@/components/forms/Label';

const signupSchema = z.object({
  displayName: displayNameSchema,
  email: emailSchema,
  password: passwordSchema,
});

type SignupValues = z.infer<typeof signupSchema>;

export function SignupPage() {
  const navigate = useNavigate();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { displayName: '' },
  });

  const passwordVal = watch('password') ?? '';
  const strengthScore =
    (passwordVal.length >= 8 ? 1 : 0) +
    (/[a-zA-Z]/.test(passwordVal) ? 1 : 0) +
    (/[0-9]/.test(passwordVal) ? 1 : 0) +
    (passwordVal.length >= 12 ? 1 : 0);

  const onSubmit = async (values: SignupValues) => {
    setServerError(null);
    const appUrl = import.meta.env.VITE_APP_URL ?? window.location.origin;
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { display_name: values.displayName },
        emailRedirectTo: `${appUrl}/auth/callback`,
      },
    });
    if (error) {
      setServerError(error.message);
      return;
    }
    if (data.session) {
      navigate('/app', { replace: true });
    } else {
      setConfirmationSent(true);
    }
  };

  if (confirmationSent) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
        <div className="rounded-lg border border-border bg-surface p-6 text-center shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-text">Check your email</h1>
          <p className="mt-2 text-sm text-text-muted">
            We sent a confirmation link to your email address. Open it to finish setting up your
            account.
          </p>
          <Link to="/login" className="mt-6 inline-block">
            <Button variant="secondary">Back to login</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-lg border border-border bg-surface p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-text">Create your account</h1>
        <p className="mt-1 text-sm text-text-muted">Start organizing and revising DSA problems.</p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-md border border-danger/40 bg-danger/10 p-3 text-sm text-danger"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <div>
            <Label htmlFor="signup-name">Display name</Label>
            <Input
              id="signup-name"
              type="text"
              autoComplete="name"
              className="mt-1"
              aria-describedby={errors.displayName ? 'signup-name-err' : undefined}
              {...register('displayName')}
            />
            {errors.displayName && (
              <p id="signup-name-err" className="mt-1 text-xs text-danger">
                {errors.displayName.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="signup-email">Email</Label>
            <Input
              id="signup-email"
              type="email"
              autoComplete="email"
              className="mt-1"
              aria-describedby={errors.email ? 'signup-email-err' : undefined}
              {...register('email')}
            />
            {errors.email && (
              <p id="signup-email-err" className="mt-1 text-xs text-danger">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="signup-password">Password</Label>
            <Input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              className="mt-1"
              aria-describedby="signup-password-help signup-password-err"
              {...register('password')}
            />
            <div className="mt-2 flex items-center gap-2" id="signup-password-help">
              <div className="flex flex-1 gap-1" aria-hidden="true">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className={`h-1.5 flex-1 rounded-full ${
                      strengthScore >= step ? 'bg-primary' : 'bg-surface-muted'
                    }`}
                  />
                ))}
              </div>
              <span className="text-xs text-text-muted">8+ chars, letter + digit</span>
            </div>
            {errors.password && (
              <p id="signup-password-err" className="mt-1 text-xs text-danger">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-text-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-primary-dark hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
