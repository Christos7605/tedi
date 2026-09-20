import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { RegisterSchema, type RegisterInput } from '@tedi/shared';
import { authApi } from '../../api/auth';
import { useAuth } from '../../lib/auth-context';
import { useFieldErrors } from '../../lib/use-field-errors';
import { Button } from '../ui/Button';
import { FieldGroup, Input } from '../ui/Input';
import { Alert } from '../ui/Alert';
import { Spinner } from '../ui/Spinner';

type FormValues = Omit<RegisterInput, 'latitude' | 'longitude'> & {
  latitude: string;
  longitude: string;
};

const EMPTY: FormValues = {
  username: '',
  password: '',
  confirmPassword: '',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  postalCode: '',
  country: '',
  taxId: '',
  latitude: '',
  longitude: '',
};

type AvailabilityState = 'idle' | 'checking' | 'free' | 'taken';

export function RegisterForm() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [availability, setAvailability] = useState<AvailabilityState>('idle');
  const [locating, setLocating] = useState(false);
  const { fieldErrors, formError, setFormError, clearField, validate, applyApiError } =
    useFieldErrors<FormValues>();

  // Live username availability check
  useEffect(() => {
    const username = values.username.trim();
    if (username.length < 3) {
      setAvailability('idle');
      return;
    }

    setAvailability('checking');
    const controller = new AbortController();
    const timer = setTimeout(() => {
      authApi
        .usernameAvailable(username)
        .then((result) => {
          if (!controller.signal.aborted) {
            setAvailability(result.available ? 'free' : 'taken');
          }
        })
        .catch(() => {
          // A failed check must not block the form, as the API validates on submit
          if (!controller.signal.aborted) setAvailability('idle');
        });
    }, 450);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [values.username]);

  const update =
    (field: keyof FormValues) =>
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      clearField(field);
      setFormError(null);
    };

  // Function that fills the geolocation coordinates the API stores alongside the address
  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setFormError('This browser cannot provide your location. Enter coordinates manually.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setValues((current) => ({
          ...current,
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
        }));
        setLocating(false);
      },
      () => {
        setFormError('Location access was denied. Enter coordinates manually, or leave them blank.');
        setLocating(false);
      },
      { timeout: 10_000 },
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    // Coordinates are optional, but we need both or neither
    const hasLat = values.latitude.trim() !== '';
    const hasLng = values.longitude.trim() !== '';
    if (hasLat !== hasLng) {
      setFormError('Provide both latitude and longitude, or leave both blank.');
      return;
    }

    const candidate = {
      ...values,
      postalCode: values.postalCode?.trim() ? values.postalCode : undefined,
      latitude: hasLat ? Number(values.latitude) : undefined,
      longitude: hasLng ? Number(values.longitude) : undefined,
    };

    const parsed = validate(RegisterSchema as never, candidate);
    if (!parsed) return;

    setSubmitting(true);
    try {
      const result = await register(parsed as RegisterInput);
      await navigate({
        to: '/registration-received',
        search: { username: result.username },
      });
    } catch (error) {
      applyApiError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const usernameHint = {
    idle: 'Letters, digits, dot, dash and underscore.',
    checking: 'Checking availability…',
    free: 'That username is available.',
    taken: 'That username is taken. Pick another one.',
  }[availability];

  return (
    <form onSubmit={handleSubmit} className="space-y-8" noValidate>
      {formError && <Alert tone="error">{formError}</Alert>}

      <FieldGroup title="Account" description="How you will sign in.">
        <Input
          label="Username"
          value={values.username}
          onChange={update('username')}
          error={fieldErrors.username ?? (availability === 'taken' ? usernameHint : undefined)}
          hint={availability === 'taken' ? undefined : usernameHint}
          autoComplete="username"
          required
          adornment={
            availability === 'checking' ? (
              <Spinner size="sm" className="text-ink-300" />
            ) : availability === 'free' ? (
              <span className="text-verd-600" aria-label="Available">✓</span>
            ) : availability === 'taken' ? (
              <span className="text-flag-600" aria-label="Taken">✕</span>
            ) : null
          }
        />
        <Input
          label="Tax number (ΑΦΜ)"
          value={values.taxId}
          onChange={update('taxId')}
          error={fieldErrors.taxId}
          hint="Nine digits."
          inputMode="numeric"
          required
        />
        <Input
          label="Password"
          type="password"
          value={values.password}
          onChange={update('password')}
          error={fieldErrors.password}
          hint="At least 8 characters, with a letter and a digit."
          autoComplete="new-password"
          required
        />
        <Input
          label="Confirm password"
          type="password"
          value={values.confirmPassword}
          onChange={update('confirmPassword')}
          error={fieldErrors.confirmPassword}
          autoComplete="new-password"
          required
        />
      </FieldGroup>

      <div className="rule-fade" />

      <FieldGroup title="About you">
        <Input
          label="First name"
          value={values.firstName}
          onChange={update('firstName')}
          error={fieldErrors.firstName}
          autoComplete="given-name"
          required
        />
        <Input
          label="Last name"
          value={values.lastName}
          onChange={update('lastName')}
          error={fieldErrors.lastName}
          autoComplete="family-name"
          required
        />
        <Input
          label="Email"
          type="email"
          value={values.email}
          onChange={update('email')}
          error={fieldErrors.email}
          autoComplete="email"
          required
        />
        <Input
          label="Phone"
          type="tel"
          value={values.phone}
          onChange={update('phone')}
          error={fieldErrors.phone}
          autoComplete="tel"
          required
        />
      </FieldGroup>

      <div className="rule-fade" />

      <FieldGroup title="Where you are" description="Used to show events near you.">
        <Input
          label="Street address"
          value={values.address}
          onChange={update('address')}
          error={fieldErrors.address}
          autoComplete="street-address"
          className="sm:col-span-2"
          required
        />
        <Input
          label="City"
          value={values.city}
          onChange={update('city')}
          error={fieldErrors.city}
          autoComplete="address-level2"
          required
        />
        <Input
          label="Postal code"
          value={values.postalCode ?? ''}
          onChange={update('postalCode')}
          error={fieldErrors.postalCode}
          autoComplete="postal-code"
        />
        <Input
          label="Country"
          value={values.country}
          onChange={update('country')}
          error={fieldErrors.country}
          autoComplete="country-name"
          className="sm:col-span-2"
          required
        />
        <Input
          label="Latitude"
          value={values.latitude}
          onChange={update('latitude')}
          error={fieldErrors.latitude}
          placeholder="37.983810"
          inputMode="decimal"
        />
        <Input
          label="Longitude"
          value={values.longitude}
          onChange={update('longitude')}
          error={fieldErrors.longitude}
          placeholder="23.727539"
          inputMode="decimal"
        />
        <div className="sm:col-span-2">
          <Button type="button" variant="secondary" size="sm" loading={locating} onClick={useMyLocation}>
            Use my current location
          </Button>
        </div>
      </FieldGroup>

      <div className="rule-fade" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-ink-400">
          An administrator reviews every new account before it can book or publish.
        </p>
        <Button
          type="submit"
          size="lg"
          loading={submitting}
          disabled={availability === 'taken'}
          className="sm:w-auto"
        >
          {submitting ? 'Sending' : 'Create account'}
        </Button>
      </div>
    </form>
  );
}