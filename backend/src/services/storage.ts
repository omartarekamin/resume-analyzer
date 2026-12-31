import {
  DeleteObjectsCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  type DeleteObjectsCommandOutput,
} from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';

const DELETE_BATCH_SIZE = 1000;
const ACCOUNT_DELETE_CONFIG_ERROR = 'Account deletion is not configured.';
const ACCOUNT_DELETE_ERROR = 'Could not delete your account. Try again.';
const SUBMISSION_DELETE_CONFIG_ERROR = 'Submission deletion is not configured.';
const SUBMISSION_DELETE_ERROR = 'Could not delete the submission. Try again.';
const RESUME_FILE_ERROR = 'Could not load the resume file. Try again.';
const RESUME_UPLOAD_ERROR = 'Could not store the resume. Try again.';
const RESUME_UPLOAD_CONFIG_ERROR = 'Resume upload is not configured.';

interface StorageConfig {
  client: S3Client;
  bucket: string;
}

function readStorageConfig(configErrorMessage = ACCOUNT_DELETE_CONFIG_ERROR): StorageConfig {
  const {
    AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY,
    AWS_ENDPOINT_URL_S3,
    AWS_REGION,
    S3_BUCKET_NAME,
  } = env;

  if (
    !AWS_ACCESS_KEY_ID ||
    !AWS_SECRET_ACCESS_KEY ||
    !AWS_ENDPOINT_URL_S3 ||
    !AWS_REGION ||
    !S3_BUCKET_NAME
  ) {
    throw new AppError(500, 'INTERNAL_ERROR', configErrorMessage);
  }

  const client = new S3Client({
    region: AWS_REGION,
    endpoint: AWS_ENDPOINT_URL_S3,
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    credentials: {
      accessKeyId: AWS_ACCESS_KEY_ID,
      secretAccessKey: AWS_SECRET_ACCESS_KEY,
    },
  });

  return { client, bucket: S3_BUCKET_NAME };
}

export function ensureStorageConfigured(): void {
  readStorageConfig();
}

async function listKeys(client: S3Client, bucket: string, prefix: string): Promise<string[]> {
  const keys: string[] = [];
  let continuationToken: string | undefined;

  do {
    const result = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    );

    for (const item of result.Contents ?? []) {
      if (item.Key) {
        keys.push(item.Key);
      }
    }

    continuationToken = result.IsTruncated ? result.NextContinuationToken : undefined;
  } while (continuationToken);

  return keys;
}

async function deleteKeys(client: S3Client, bucket: string, keys: string[]): Promise<void> {
  for (let index = 0; index < keys.length; index += DELETE_BATCH_SIZE) {
    const batch = keys.slice(index, index + DELETE_BATCH_SIZE);
    const result: DeleteObjectsCommandOutput = await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: {
          Objects: batch.map((key) => ({ Key: key })),
          Quiet: true,
        },
      }),
    );
    if ((result.Errors?.length ?? 0) > 0) {
      throw new AppError(500, 'INTERNAL_ERROR', ACCOUNT_DELETE_ERROR);
    }
  }
}

export async function putStoredObject(
  fileKey: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<void> {
  const { client, bucket } = readStorageConfig(RESUME_UPLOAD_CONFIG_ERROR);

  try {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: fileKey,
        Body: bytes,
        ContentType: contentType,
      }),
    );
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(500, 'INTERNAL_ERROR', RESUME_UPLOAD_ERROR);
  }
}

export async function getStoredObject(fileKey: string): Promise<Uint8Array> {
  const { client, bucket } = readStorageConfig(RESUME_FILE_ERROR);

  try {
    const result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: fileKey }));
    if (!result.Body) {
      throw new AppError(500, 'INTERNAL_ERROR', RESUME_FILE_ERROR);
    }
    return await result.Body.transformToByteArray();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(500, 'INTERNAL_ERROR', RESUME_FILE_ERROR);
  }
}

export async function deleteStoredObject(fileKey: string): Promise<void> {
  const { client, bucket } = readStorageConfig(SUBMISSION_DELETE_CONFIG_ERROR);

  try {
    const existing = await listKeys(client, bucket, fileKey);
    if (existing.includes(fileKey)) {
      await deleteKeys(client, bucket, [fileKey]);
    }

    const remaining = await listKeys(client, bucket, fileKey);
    if (remaining.includes(fileKey)) {
      throw new AppError(500, 'INTERNAL_ERROR', SUBMISSION_DELETE_ERROR);
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(500, 'INTERNAL_ERROR', SUBMISSION_DELETE_ERROR);
  }
}

export async function deleteUserObjects(userId: string): Promise<void> {
  const { client, bucket } = readStorageConfig();
  const prefix = `${userId}/`;

  try {
    const keys = await listKeys(client, bucket, prefix);
    if (keys.length > 0) {
      await deleteKeys(client, bucket, keys);
    }

    const remaining = await listKeys(client, bucket, prefix);
    if (remaining.length > 0) {
      throw new AppError(500, 'INTERNAL_ERROR', ACCOUNT_DELETE_ERROR);
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(500, 'INTERNAL_ERROR', ACCOUNT_DELETE_ERROR);
  }
}
