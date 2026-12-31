export const API_BASE_PATH = '/api/v1';

export const API_ENDPOINTS = {
  submissions: `${API_BASE_PATH}/submissions`,
  submission: (id: string) => `${API_BASE_PATH}/submissions/${encodeURIComponent(id)}`,
  submissionAnalyze: (id: string) =>
    `${API_BASE_PATH}/submissions/${encodeURIComponent(id)}/analyze`,
  submissionFile: (id: string) => `${API_BASE_PATH}/submissions/${encodeURIComponent(id)}/file`,
  account: `${API_BASE_PATH}/account`,
} as const;
