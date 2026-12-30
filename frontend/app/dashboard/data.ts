import { redirect } from 'next/navigation';
import { ApiError, listSubmissions } from '@/lib/api-client';
import { auth } from '@/lib/auth/server';
import type { SubmissionsListResponse } from '@/lib/schemas';

const FALLBACK_ERROR_MESSAGE = 'Could not load submissions. Try again.';

export interface DashboardData {
  displayName: string;
  result: SubmissionsListResponse | null;
  error: string | null;
}

export async function loadDashboardData({
  q,
  page,
}: {
  q: string;
  page: number;
}): Promise<DashboardData> {
  const [{ data: sessionData }, { data: tokenData }] = await Promise.all([
    auth.getSession(),
    auth.token(),
  ]);
  if (!sessionData?.session || !tokenData?.token) {
    redirect('/login');
  }

  const displayName = sessionData.user.name?.trim() || sessionData.user.email;

  try {
    const result = await listSubmissions({ token: tokenData.token, q, page });
    return { displayName, result, error: null };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect('/login');
    }
    return {
      displayName,
      result: null,
      error: error instanceof ApiError ? error.message : FALLBACK_ERROR_MESSAGE,
    };
  }
}
