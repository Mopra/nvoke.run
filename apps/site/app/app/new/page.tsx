import type { Metadata } from 'next';
import { IcpSearchScreen } from '@/components/app/icp-search-screen';
import { NewSearchScreen } from '@/components/app/new-search-screen';
import { WebsiteScreen } from '@/components/app/site-profile';
import { prefillFromParams, type RouteParams } from '@/lib/app/entry';
import { isFormKind } from '@/lib/app/search-form';

export const metadata: Metadata = { title: 'New search' };

/**
 * `/app/new` is Sonar: it asks who you sell to, in plain words (kind `icp`).
 * The other ways to search hang off it: `?site=1` opens a blank website field
 * (a read already on file lives at `/app/website`), `?manual=1` the form by
 * hand, and `?kind=local` (and the other kinds) the form on that tab.
 * `?trade=` and `?city=` fill in the local form's what and where.
 */
export default async function NewSearchPage({ searchParams }: { searchParams: Promise<RouteParams> }) {
  const params = await searchParams;
  const { kind, manual, site } = params;
  const prefill = prefillFromParams(params);
  if (site !== undefined) return <WebsiteScreen fresh />;
  if (prefill) return <NewSearchScreen initialKind="local" prefill={prefill} />;
  if (manual !== undefined || kind !== undefined) return <NewSearchScreen initialKind={isFormKind(kind) ? kind : 'local'} />;
  return <IcpSearchScreen />;
}
