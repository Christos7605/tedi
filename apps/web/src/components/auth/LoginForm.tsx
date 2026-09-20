import { useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { LoginSchema, type LoginInput } from '@tedi/shared';
import { useAuth } from '../../lib/auth-context';
import { useFieldErrors } from '../../lib/use-field-errors';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Alert } from '../ui/Alert';

export function LoginForm({ redirectTo = '/' }: { redirectTo?: string }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState<LoginInput>({ username: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const { fieldErrors, formError, setFormError, clearField, validate, applyApiError } =
    useFieldErrors<LoginInput>();

  const update = (field: keyof LoginInput) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    clearField(field);
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const parsed = validate(LoginSchema, values);
    if (!parsed) return;

    setSubmitting(true);
    try {
      await login(parsed.username, parsed.password);
      await navigate({ to: redirectTo });
    } catch (error) {
      // A pending or rejected account gets a specific 403 message from the API whereas
      // wrong credentials get a deliberately vague 401
      applyApiError(error);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {formError && <Alert tone="error">{formError}</Alert>}

      <Input
        label="Username"
        name="username"
        autoComplete="username"
        value={values.username}
        onChange={update('username')}
        error={fieldErrors.username}
        placeholder="your.username"
        required
      />

      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={values.password}
        onChange={update('password')}
        error={fieldErrors.password}
        placeholder="••••••••"
        required
      />

      <Button type="submit" size="lg" fullWidth loading={submitting}>
        {submitting ? 'Signing in' : 'Sign in'}
      </Button>
    </form>
  );
}