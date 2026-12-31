'use client';

import type { FormEvent } from 'react';
import { ArrowRightIcon, CircleAlertIcon } from 'lucide-react';
import { ResumeDropzone } from './resume-dropzone';
import type { NewAnalysisField, NewAnalysisFieldErrors, NewAnalysisValues } from '../validation';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';

const INPUT_CLASS =
  'h-12 rounded-xl border-transparent bg-card px-4 text-sm text-foreground shadow-lg shadow-midnight/5 placeholder:text-muted-foreground/70 focus-visible:border-transparent focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm';

const TEXTAREA_CLASS =
  'min-h-[6.5rem] rounded-xl border-transparent bg-card px-4 py-3 text-sm leading-relaxed text-foreground shadow-lg shadow-midnight/5 placeholder:text-muted-foreground/70 focus-visible:border-transparent focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm';

const LABEL_CLASS = 'text-[13px] font-semibold leading-none text-foreground';

interface AnalysisTextFieldProps {
  id: string;
  name: 'companyName' | 'jobTitle' | 'jobDescription';
  label: string;
  value: string;
  placeholder: string;
  error?: string;
  disabled: boolean;
  multiline?: boolean;
  maxLength: number;
  autoComplete?: string;
  onChange: (field: NewAnalysisField, value: string) => void;
}

function AnalysisTextField({
  id,
  name,
  label,
  value,
  placeholder,
  error,
  disabled,
  multiline = false,
  maxLength,
  autoComplete,
  onChange,
}: AnalysisTextFieldProps) {
  const errorId = `${id}-error`;
  const sharedProps = {
    id,
    name,
    value,
    placeholder,
    maxLength,
    disabled,
    required: true,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
  };

  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <FieldLabel htmlFor={id} className={LABEL_CLASS}>
        {label}
      </FieldLabel>
      {multiline ? (
        <Textarea
          {...sharedProps}
          onChange={(event) => onChange(name, event.target.value)}
          className={TEXTAREA_CLASS}
        />
      ) : (
        <Input
          {...sharedProps}
          type="text"
          autoComplete={autoComplete}
          onChange={(event) => onChange(name, event.target.value)}
          className={INPUT_CLASS}
        />
      )}
      {error ? <FieldError id={errorId}>{error}</FieldError> : null}
    </Field>
  );
}

function ResumeField({
  file,
  error,
  disabled,
  onFileChange,
  onReject,
}: {
  file: File | null;
  error?: string;
  disabled: boolean;
  onFileChange: (file: File | null) => void;
  onReject: (message: string) => void;
}) {
  return (
    <Field data-invalid={error ? 'true' : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <FieldLabel htmlFor="resume-upload" className={LABEL_CLASS}>
          Upload Resume
        </FieldLabel>
        <span className="text-xs text-muted-foreground">PDF or .docx (max. 20 MB)</span>
      </div>
      <ResumeDropzone
        file={file}
        error={error}
        disabled={disabled}
        onFileChange={onFileChange}
        onReject={onReject}
      />
      {error ? <FieldError id="resume-error">{error}</FieldError> : null}
    </Field>
  );
}

export interface AnalysisFormProps {
  values: NewAnalysisValues;
  resume: File | null;
  fieldErrors: NewAnalysisFieldErrors;
  formError: string | null;
  phase: 'idle' | 'creating';
  onFieldChange: (field: NewAnalysisField, value: string) => void;
  onFileChange: (file: File | null) => void;
  onFileReject: (message: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function AnalysisForm({
  values,
  resume,
  fieldErrors,
  formError,
  phase,
  onFieldChange,
  onFileChange,
  onFileReject,
  onSubmit,
}: AnalysisFormProps) {
  const isBusy = phase !== 'idle';

  return (
    <form
      className="mx-auto flex w-full max-w-[52.5rem] flex-col gap-4"
      onSubmit={onSubmit}
      noValidate
    >
      <FieldGroup className="gap-4">
        <AnalysisTextField
          id="company-name"
          name="companyName"
          label="Company Name"
          value={values.companyName}
          placeholder="Northwind Labs"
          error={fieldErrors.companyName}
          disabled={isBusy}
          maxLength={120}
          autoComplete="organization"
          onChange={onFieldChange}
        />
        <AnalysisTextField
          id="job-title"
          name="jobTitle"
          label="Job Title"
          value={values.jobTitle}
          placeholder="Senior Frontend Engineer"
          error={fieldErrors.jobTitle}
          disabled={isBusy}
          maxLength={120}
          autoComplete="organization-title"
          onChange={onFieldChange}
        />
        <AnalysisTextField
          id="job-description"
          name="jobDescription"
          label="Job Description"
          multiline
          value={values.jobDescription}
          placeholder="Northwind Labs is hiring a Senior Frontend Engineer to build accessible design systems in React and TypeScript. You will partner with product and design, improve performance, and ship tested interfaces for a global audience."
          error={fieldErrors.jobDescription}
          disabled={isBusy}
          maxLength={20_000}
          onChange={onFieldChange}
        />
        <ResumeField
          file={resume}
          error={fieldErrors.resume}
          disabled={isBusy}
          onFileChange={onFileChange}
          onReject={onFileReject}
        />
      </FieldGroup>

      {formError ? (
        <Alert
          variant="destructive"
          className="rounded-2xl border-0 bg-card p-4 shadow-lg shadow-midnight/5"
        >
          <CircleAlertIcon aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <Button
        type="submit"
        size="lg"
        disabled={isBusy}
        className="h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground shadow-lg shadow-sea-green/25 hover:bg-primary/90"
      >
        {phase === 'creating' ? (
          <>
            <Spinner className="size-4" aria-hidden="true" />
            Uploading resume
          </>
        ) : (
          <>
            Analyze resume
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </>
        )}
      </Button>
    </form>
  );
}
