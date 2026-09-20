import { createFileRoute, Link } from '@tanstack/react-router';
import { requireGuest } from '../lib/guards';
import { RegisterForm } from '../components/auth/RegisterForm';
import { Card, CardBody } from '../components/ui/Card';

export const Route = createFileRoute('/register')({
  beforeLoad: ({ context }) => requireGuest(context.auth),
  component: RegisterPage,
});

function RegisterPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8">
        <p className="eyebrow mb-2">Join the box office</p>
        <h1 className="font-display text-3xl font-bold tracking-tight">Create your account</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-500">
          One account covers both sides of the counter: book tickets for other people's events, and
          publish your own.
        </p>
      </div>

      <Card>
        <CardBody className="sm:px-8 sm:py-8">
          <RegisterForm />
        </CardBody>
      </Card>

      <p className="mt-6 text-center text-[13px] text-ink-500">
        Already registered?{' '}
        <Link to="/login" className="font-medium text-brass-600 underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}