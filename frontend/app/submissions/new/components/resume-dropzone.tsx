'use client';

import { useDropzone, type FileRejection } from 'react-dropzone';
import { CheckCircle2Icon, FileTextIcon } from 'lucide-react';
import { MAX_RESUME_BYTES } from '../validation';
import { formatFileSize } from '@/lib/format';
import { cn } from '@/lib/utils';

const RESUME_ACCEPT = {
  'application/pdf': ['.pdf'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
};

function getRejectionMessage(rejections: FileRejection[]): string {
  const firstRejection = rejections[0];
  if (!firstRejection) {
    return 'Could not use that file. Choose a PDF or .docx resume.';
  }

  const firstError = firstRejection.errors[0];
  if (!firstError) {
    return 'Could not use that file. Choose a PDF or .docx resume.';
  }
  if (firstError.code === 'file-too-large') {
    return 'Resume must be 20 MB or smaller.';
  }
  if (firstError.code === 'file-invalid-type') {
    return 'Upload a PDF or .docx resume.';
  }
  if (firstError.code === 'too-many-files') {
    return 'Upload one resume file at a time.';
  }
  return 'Could not use that file. Choose a PDF or .docx resume.';
}

export interface ResumeDropzoneProps {
  file: File | null;
  error?: string;
  disabled?: boolean;
  onFileChange: (file: File | null) => void;
  onReject: (message: string) => void;
}

export function ResumeDropzone({
  file,
  error,
  disabled = false,
  onFileChange,
  onReject,
}: ResumeDropzoneProps) {
  const { getRootProps, getInputProps, inputRef, open, isDragActive } = useDropzone({
    accept: RESUME_ACCEPT,
    maxSize: MAX_RESUME_BYTES,
    multiple: false,
    noClick: true,
    noKeyboard: true,
    disabled,
    onDrop: (acceptedFiles, fileRejections) => {
      if (fileRejections.length > 0) {
        onReject(getRejectionMessage(fileRejections));
        return;
      }
      const acceptedFile = acceptedFiles[0];
      if (acceptedFile) {
        onFileChange(acceptedFile);
      }
    },
  });
  function handleRemove() {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onFileChange(null);
  }

  return (
    <div
      {...getRootProps({
        className: cn(
          'flex min-h-[8.625rem] w-full flex-col items-center justify-center gap-2 rounded-3xl bg-card px-4 py-3 text-center shadow-lg shadow-midnight/5 transition-colors',
          isDragActive && 'bg-sea-green/15 ring-3 ring-sea-green/60',
          error && !isDragActive && 'ring-3 ring-destructive/25',
          disabled && 'opacity-70',
        ),
      })}
    >
      <input {...getInputProps({ 'aria-label': 'Upload resume' })} />
      <button
        id="resume-upload"
        type="button"
        onClick={open}
        disabled={disabled}
        aria-describedby={error ? 'resume-error' : undefined}
        className="flex flex-col items-center gap-1.5 rounded-2xl px-2 py-1 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-midnight text-sea-green">
          <FileTextIcon className="size-4" aria-hidden="true" />
        </span>
        <span className="text-sm font-semibold text-foreground">
          Click to upload or drag and drop
        </span>
        <span className="text-xs text-muted-foreground">PDF or .docx (max. 20 MB)</span>
      </button>

      {file ? (
        <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full bg-sea-green/15 px-3 py-1 text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <CheckCircle2Icon className="size-3.5 shrink-0 text-midnight" aria-hidden="true" />
            <span className="max-w-[min(52vw,18rem)] truncate text-xs font-semibold text-foreground">
              {file.name}
            </span>
          </span>
          <span className="font-mono text-[11px]">{formatFileSize(file.size)}</span>
          <button
            type="button"
            onClick={open}
            disabled={disabled}
            className="text-[11px] font-semibold text-midnight underline underline-offset-2 hover:text-cerulean focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={handleRemove}
            disabled={disabled}
            className="text-[11px] font-semibold text-destructive underline underline-offset-2 hover:text-destructive/80 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none"
          >
            Remove
          </button>
        </div>
      ) : null}
    </div>
  );
}
