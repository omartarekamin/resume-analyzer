import { SignOutButton } from '@/components/auth/sign-out-button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteAccountDialog } from './delete-account-dialog';

export function AccountView({ email }: { email: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">
          Account
        </h1>
        <p className="text-sm text-muted-foreground">Manage your sign-in and account data.</p>
      </div>

      <Card className="gap-4 rounded-3xl px-1 py-2 ring-0 shadow-lg shadow-midnight/5">
        <CardHeader>
          <CardTitle>
            <h2 className="font-heading text-lg font-semibold">Signed in as</h2>
          </CardTitle>
          <CardDescription>Your account email is used to sign in.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="rounded-2xl bg-muted px-4 py-3 font-mono text-sm break-all text-foreground">
            {email}
          </p>
          <div className="max-w-xs">
            <SignOutButton />
          </div>
        </CardContent>
      </Card>

      <Card className="gap-4 rounded-3xl px-1 py-2 ring-0 shadow-lg shadow-midnight/5">
        <CardHeader>
          <CardTitle>
            <h2 className="font-heading text-lg font-semibold">Delete account</h2>
          </CardTitle>
          <CardDescription>
            Permanently remove your account, submissions, resume files and results.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DeleteAccountDialog email={email} />
        </CardContent>
      </Card>
    </div>
  );
}
