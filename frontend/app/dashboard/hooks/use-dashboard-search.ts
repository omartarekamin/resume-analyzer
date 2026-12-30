'use client';

import { useEffect, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

const SEARCH_DEBOUNCE_MS = 500;

function replaceQuery(
  router: ReturnType<typeof useRouter>,
  pathname: string,
  currentQuery: string,
  update: (params: URLSearchParams) => void,
): void {
  const params = new URLSearchParams(currentQuery);
  update(params);
  const query = params.toString();
  router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
}

export function useDashboardSearch(q: string) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const [isPending, startTransition] = useTransition();
  const [searchText, setSearchText] = useState(q);
  const [previousQ, setPreviousQ] = useState(q);

  if (q !== previousQ) {
    setPreviousQ(q);
    if (q !== searchText.trim()) {
      setSearchText(q);
    }
  }

  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === q) {
      return;
    }

    const timer = setTimeout(() => {
      startTransition(() => {
        replaceQuery(router, pathname, searchParamsString, (params) => {
          if (trimmed) {
            params.set('q', trimmed);
          } else {
            params.delete('q');
          }
          params.delete('page');
        });
      });
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchText, q, searchParamsString, pathname, router, startTransition]);

  function clearSearch() {
    setSearchText('');
    startTransition(() => {
      replaceQuery(router, pathname, searchParamsString, (params) => {
        params.delete('q');
        params.delete('page');
      });
    });
  }

  function changePage(nextPage: number) {
    startTransition(() => {
      replaceQuery(router, pathname, searchParamsString, (params) => {
        if (nextPage <= 1) {
          params.delete('page');
        } else {
          params.set('page', String(nextPage));
        }
      });
    });
  }

  function refresh() {
    startTransition(() => {
      router.refresh();
    });
  }

  return { searchText, setSearchText, clearSearch, changePage, refresh, isPending };
}
