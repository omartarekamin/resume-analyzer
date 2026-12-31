import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  clientConfig: vi.fn(),
}));

vi.mock('@aws-sdk/client-s3', () => {
  class S3Client {
    constructor(config: unknown) {
      mocks.clientConfig(config);
    }

    send(command: unknown): Promise<unknown> {
      const result: unknown = mocks.send(command);
      return Promise.resolve(result);
    }
  }

  function ListObjectsV2Command(input: unknown) {
    return { kind: 'list', input };
  }

  function DeleteObjectsCommand(input: unknown) {
    return { kind: 'delete', input };
  }

  function GetObjectCommand(input: unknown) {
    return { kind: 'get', input };
  }

  function PutObjectCommand(input: unknown) {
    return { kind: 'put', input };
  }

  return {
    S3Client,
    ListObjectsV2Command,
    DeleteObjectsCommand,
    GetObjectCommand,
    PutObjectCommand,
  };
});

vi.mock('../config/env.js', () => ({
  env: {
    AWS_ACCESS_KEY_ID: 'key-id',
    AWS_SECRET_ACCESS_KEY: 'secret',
    AWS_ENDPOINT_URL_S3: 'https://storage.example.com',
    AWS_REGION: 'us-east-1',
    S3_BUCKET_NAME: 'resumes',
  },
}));

import {
  deleteStoredObject,
  deleteUserObjects,
  ensureStorageConfigured,
  getStoredObject,
  putStoredObject,
} from './storage.js';

const ORIGINAL_BUCKET = env.S3_BUCKET_NAME;

beforeEach(() => {
  vi.clearAllMocks();
  env.S3_BUCKET_NAME = ORIGINAL_BUCKET;
});

afterEach(() => {
  env.S3_BUCKET_NAME = ORIGINAL_BUCKET;
});

describe('deleteUserObjects', () => {
  it('lists, deletes and verifies all objects under the user prefix', async () => {
    mocks.send
      .mockResolvedValueOnce({ Contents: [{ Key: 'user-1/a.pdf' }], IsTruncated: false })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Contents: [], IsTruncated: false });

    await deleteUserObjects('user-1');

    expect(mocks.clientConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        region: 'us-east-1',
        endpoint: 'https://storage.example.com',
        forcePathStyle: true,
        requestChecksumCalculation: 'WHEN_REQUIRED',
      }),
    );
    expect(mocks.send.mock.calls[0]?.[0]).toMatchObject({
      kind: 'list',
      input: { Bucket: 'resumes', Prefix: 'user-1/' },
    });
    expect(mocks.send.mock.calls[1]?.[0]).toEqual({
      kind: 'delete',
      input: {
        Bucket: 'resumes',
        Delete: { Objects: [{ Key: 'user-1/a.pdf' }], Quiet: true },
      },
    });
    expect(mocks.send.mock.calls[2]?.[0]).toMatchObject({
      kind: 'list',
      input: { Bucket: 'resumes', Prefix: 'user-1/' },
    });
  });

  it('does nothing when there are no objects and follows pagination tokens', async () => {
    mocks.send
      .mockResolvedValueOnce({ Contents: [], IsTruncated: true, NextContinuationToken: 'next' })
      .mockResolvedValueOnce({ Contents: [{ Key: 'user-1/b.docx' }], IsTruncated: false })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Contents: [], IsTruncated: false });

    await deleteUserObjects('user-1');

    expect(mocks.send.mock.calls[1]?.[0]).toMatchObject({
      kind: 'list',
      input: { ContinuationToken: 'next' },
    });
    expect(mocks.send).toHaveBeenCalledTimes(4);
  });

  it('skips delete requests when the user has no stored files', async () => {
    mocks.send
      .mockResolvedValueOnce({ Contents: [], IsTruncated: false })
      .mockResolvedValueOnce({ Contents: [], IsTruncated: false });

    await deleteUserObjects('user-1');

    expect(mocks.send).toHaveBeenCalledTimes(2);
    expect(mocks.send).not.toHaveBeenCalledWith(expect.objectContaining({ kind: 'delete' }));
  });

  it('fails when objects remain after deletion', async () => {
    mocks.send
      .mockResolvedValueOnce({ Contents: [{ Key: 'user-1/a.pdf' }], IsTruncated: false })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Contents: [{ Key: 'user-1/a.pdf' }], IsTruncated: false });

    await expect(deleteUserObjects('user-1')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not delete your account. Try again.',
    });
  });

  it('fails when the delete response reports errors or the storage call throws', async () => {
    mocks.send
      .mockResolvedValueOnce({ Contents: [{ Key: 'user-1/a.pdf' }], IsTruncated: false })
      .mockResolvedValueOnce({ Errors: [{ Key: 'user-1/a.pdf', Code: 'AccessDenied' }] });

    await expect(deleteUserObjects('user-1')).rejects.toBeInstanceOf(AppError);

    mocks.send.mockReset();
    mocks.send.mockRejectedValue(new Error('network failed'));
    await expect(deleteUserObjects('user-1')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
    });
  });

  it('reports missing storage configuration clearly', () => {
    env.S3_BUCKET_NAME = undefined;

    expect(() => ensureStorageConfigured()).toThrow('Account deletion is not configured.');
  });
});

describe('deleteStoredObject', () => {
  it('deletes the stored object and verifies it is gone', async () => {
    mocks.send
      .mockResolvedValueOnce({ Contents: [{ Key: 'user-1/file.pdf' }], IsTruncated: false })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Contents: [], IsTruncated: false });

    await deleteStoredObject('user-1/file.pdf');

    expect(mocks.send.mock.calls[0]?.[0]).toMatchObject({
      kind: 'list',
      input: { Bucket: 'resumes', Prefix: 'user-1/file.pdf' },
    });
    expect(mocks.send.mock.calls[1]?.[0]).toEqual({
      kind: 'delete',
      input: {
        Bucket: 'resumes',
        Delete: { Objects: [{ Key: 'user-1/file.pdf' }], Quiet: true },
      },
    });
  });

  it('does not issue a delete request when the object is already gone', async () => {
    mocks.send
      .mockResolvedValueOnce({ Contents: [], IsTruncated: false })
      .mockResolvedValueOnce({ Contents: [], IsTruncated: false });

    await deleteStoredObject('user-1/file.pdf');

    expect(mocks.send).toHaveBeenCalledTimes(2);
    expect(mocks.send).not.toHaveBeenCalledWith(expect.objectContaining({ kind: 'delete' }));
  });

  it('fails when the object remains, storage errors or config is missing', async () => {
    mocks.send
      .mockResolvedValueOnce({ Contents: [{ Key: 'user-1/file.pdf' }], IsTruncated: false })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Contents: [{ Key: 'user-1/file.pdf' }], IsTruncated: false });

    await expect(deleteStoredObject('user-1/file.pdf')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not delete the submission. Try again.',
    });

    mocks.send.mockReset();
    mocks.send.mockRejectedValue(new Error('network failed'));
    await expect(deleteStoredObject('user-1/file.pdf')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not delete the submission. Try again.',
    });

    env.S3_BUCKET_NAME = undefined;
    await expect(deleteStoredObject('user-1/file.pdf')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Submission deletion is not configured.',
    });
  });
});

describe('putStoredObject', () => {
  it('uploads the original bytes with their content type', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 45]);
    mocks.send.mockResolvedValue({});

    await putStoredObject('user-1/file.pdf', bytes, 'application/pdf');

    expect(mocks.send).toHaveBeenCalledWith({
      kind: 'put',
      input: {
        Bucket: 'resumes',
        Key: 'user-1/file.pdf',
        Body: bytes,
        ContentType: 'application/pdf',
      },
    });
  });

  it('maps storage failures and missing configuration clearly', async () => {
    mocks.send.mockRejectedValue(new Error('network failed'));
    await expect(
      putStoredObject('user-1/file.pdf', new Uint8Array([1]), 'application/pdf'),
    ).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not store the resume. Try again.',
    });

    env.S3_BUCKET_NAME = undefined;
    await expect(
      putStoredObject('user-1/file.pdf', new Uint8Array([1]), 'application/pdf'),
    ).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Resume upload is not configured.',
    });
  });
});

describe('getStoredObject', () => {
  it('downloads the stored object bytes by key', async () => {
    const bytes = new Uint8Array([37, 80, 68, 70, 45]);
    mocks.send.mockResolvedValue({
      Body: { transformToByteArray: vi.fn().mockResolvedValue(bytes) },
    });

    await expect(getStoredObject('user-1/file.pdf')).resolves.toBe(bytes);
    expect(mocks.send.mock.calls[0]?.[0]).toEqual({
      kind: 'get',
      input: { Bucket: 'resumes', Key: 'user-1/file.pdf' },
    });
  });

  it('fails clearly when the object is missing or storage errors', async () => {
    mocks.send.mockResolvedValue({ Body: undefined });
    await expect(getStoredObject('user-1/missing.pdf')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not load the resume file. Try again.',
    });

    mocks.send.mockRejectedValue(new Error('network failed'));
    await expect(getStoredObject('user-1/file.pdf')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not load the resume file. Try again.',
    });
  });

  it('fails clearly when storage is not configured', async () => {
    env.S3_BUCKET_NAME = undefined;

    await expect(getStoredObject('user-1/file.pdf')).rejects.toMatchObject({
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Could not load the resume file. Try again.',
    });
  });
});
