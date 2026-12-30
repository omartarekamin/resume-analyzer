'use client';

import { useEffect, useState } from 'react';
import { ApiError, getSubmissionFile } from '@/lib/api-client';
import { redirectToLogin } from '@/lib/auth/navigation';
import { getAccessToken } from '@/lib/auth/token';

const PDF_MIME_TYPE = 'application/pdf';
const DOCX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export type SubmissionPreviewState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; kind: 'pdf'; url: string }
  | { status: 'ready'; kind: 'docx'; blob: Blob };

export function useSubmissionPreview(
  submissionId: string,
  mimeType: string,
): SubmissionPreviewState {
  const [state, setState] = useState<SubmissionPreviewState>({ status: 'loading' });

  useEffect(() => {
    let isActive = true;
    let objectUrl: string | null = null;

    async function load() {
      try {
        const token = await getAccessToken();
        if (!token) {
          redirectToLogin();
          return;
        }

        const blob = await getSubmissionFile({ id: submissionId, token });
        if (!isActive) {
          return;
        }

        if (mimeType === PDF_MIME_TYPE) {
          objectUrl = URL.createObjectURL(blob);
          setState({ status: 'ready', kind: 'pdf', url: objectUrl });
          return;
        }
        if (mimeType === DOCX_MIME_TYPE) {
          setState({ status: 'ready', kind: 'docx', blob });
          return;
        }
        setState({ status: 'error' });
      } catch (error) {
        if (!isActive) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          redirectToLogin();
          return;
        }
        setState({ status: 'error' });
      }
    }

    void load();

    return () => {
      isActive = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [submissionId, mimeType]);

  return state;
}
