import type { Metadata } from 'next';
import { SignUpForm } from './components/sign-up-form';

export const metadata: Metadata = {
  title: 'Sign up | Resume Analyzer',
};

export default function SignUpPage() {
  return <SignUpForm />;
}
