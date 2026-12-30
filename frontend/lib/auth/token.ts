'use client';

import { authClient } from './client';

let inFlightTokenRequest: Promise<string | null> | null = null;

async function requestAccessToken(): Promise<string | null> {
  try {
    const { data, error } = await authClient.token();
    if (error || !data?.token) {
      return null;
    }
    return data.token;
  } catch {
    return null;
  }
}

export function getAccessToken(): Promise<string | null> {
  if (!inFlightTokenRequest) {
    inFlightTokenRequest = requestAccessToken().finally(() => {
      inFlightTokenRequest = null;
    });
  }
  return inFlightTokenRequest;
}
