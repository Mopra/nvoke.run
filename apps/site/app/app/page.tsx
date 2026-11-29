import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SearchesScreen } from '@/components/app/searches-screen';
import { prefillFromParams, prefillPath, type RouteParams } from '@/lib/app/entry';

export const metadata: Metadata = { title: 'Searches' };

/**
 * The searches list. `?trade=dentists&city=Aarhus` (from a lead list page,
 * carried through sign up) opens the local search form filled in instead.
 */
export default async function SearchesPage({ searchParams }: { searchParams: Promise<RouteParams> }) {
  const prefill = prefillFromParams(await searchParams);
  if (prefill) redirect(prefillPath(prefill));
  return <SearchesScreen />;
}
