import type { Metadata } from 'next';
import { SignUp } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { auth } from '@clerk/nextjs/server';
import { CLERK_APPEARANCE_UNTITLED } from '@/components/app/clerk-appearance';
import { DotField } from '@/components/site/auth/dot-field';
import { LogoLoader } from '@/components/app/motion';
import { AuthFrame } from '@/components/site/auth-frame';
import { PLANS } from '@nvoke/shared';
import { afterAuthPath, type RouteParams } from '@/lib/app/entry';

export const metadata: Metadata = {
  title: 'Start free',
  description: `Find companies and emails that work, in your browser. ${PLANS.free.emailsPerMonth} verified emails a month free, no card.`,
};

// Clerk renders nothing for a visitor who is already signed in, so send them on.
// Query params ride along into /app (lib/app/entry.ts), for a visitor who is
// already signed in and for one who finishes here, by either way in.
export default async function SignUpPage({ searchParams }: { searchParams: Promise<RouteParams> }) {
  const after = afterAuthPath(await searchParams);
  if ((await auth()).userId) redirect(after);
  return (
    <AuthFrame
      title="Start free"
      label="Sign up"
      display={
        <figure>
          <DotField figure={String(PLANS.free.emailsPerMonth)} />
          <figcaption className="mt-6 grid grid-cols-3 gap-4 border-t pt-4">
            <span className="cap text-foreground">Verified emails</span>
            <span className="cap text-muted-foreground">Every month</span>
            <span className="cap text-right text-primary">No card</span>
          </figcaption>
        </figure>
      }
      lede="Runs in your browser. Nothing to install."
    >
      <SignUp appearance={CLERK_APPEARANCE_UNTITLED} fallback={<LogoLoader label="Loading sign up" />} path="/sign-up" routing="path" signInUrl="/sign-in" fallbackRedirectUrl={after} signInFallbackRedirectUrl={after} />
    </AuthFrame>
  );
}
