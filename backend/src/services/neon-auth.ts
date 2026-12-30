import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';

const NEON_API_BASE_URL = 'https://console.neon.tech/api/v2';
const AUTH_REQUEST_TIMEOUT_MS = 15_000;
const ACCOUNT_DELETE_ERROR = 'Could not delete your account. Try again.';

interface AuthAdminConfig {
  apiKey: string;
  projectId: string;
  branchId: string;
}

function readAuthAdminConfig(): AuthAdminConfig {
  const { NEON_API_KEY, NEON_PROJECT_ID, NEON_BRANCH_ID } = env;
  if (!NEON_API_KEY || !NEON_PROJECT_ID || !NEON_BRANCH_ID) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Account deletion is not configured.');
  }
  return { apiKey: NEON_API_KEY, projectId: NEON_PROJECT_ID, branchId: NEON_BRANCH_ID };
}

export function ensureAuthDeletionConfigured(): void {
  readAuthAdminConfig();
}

function buildAuthUserUrl(config: AuthAdminConfig, userId: string): string {
  const projectId = encodeURIComponent(config.projectId);
  const branchId = encodeURIComponent(config.branchId);
  const authUserId = encodeURIComponent(userId);
  return `${NEON_API_BASE_URL}/projects/${projectId}/branches/${branchId}/auth/users/${authUserId}`;
}

export async function deleteAuthUser(userId: string): Promise<void> {
  const config = readAuthAdminConfig();

  try {
    const response = await fetch(buildAuthUserUrl(config, userId), {
      method: 'DELETE',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
    });
    if (!response.ok && response.status !== 404) {
      throw new AppError(500, 'INTERNAL_ERROR', ACCOUNT_DELETE_ERROR);
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(500, 'INTERNAL_ERROR', ACCOUNT_DELETE_ERROR);
  }
}
