'use client';

import { useEffect, useRef, useState } from 'react';
import { FileTextIcon, LockIcon } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { useSubmissionPreview } from '@/hooks/use-submission-preview';
import { sanitizeRenderedDocx } from '@/lib/docx-preview';
import type { SubmissionDetail } from '@/lib/schemas';

const PDF_MIME_TYPE = 'application/pdf';

function PreviewError({ fileName }: { fileName: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 rounded-2xl bg-muted/50 px-6 text-center">
      <FileTextIcon className="size-7 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm font-semibold text-foreground">Preview unavailable</p>
      <p className="max-w-full truncate font-mono text-xs text-muted-foreground">{fileName}</p>
      <p className="text-xs text-muted-foreground">
        The review details are still available beside this panel.
      </p>
    </div>
  );
}

function FullDocxPreview({ blob, fileName }: { blob: Blob; fileName: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let isActive = true;
    container.replaceChildren();

    const render = async () => {
      try {
        const { renderAsync } = await import('docx-preview');
        if (!isActive) {
          return;
        }
        await renderAsync(blob, container, undefined, {
          className: 'docx',
          inWrapper: true,
          ignoreWidth: false,
          ignoreHeight: false,
          breakPages: true,
          renderHeaders: false,
          renderFooters: false,
        });
        if (isActive) {
          sanitizeRenderedDocx(container);
        }
      } catch {
        if (isActive) {
          setHasFailed(true);
        }
      }
    };

    void render();

    return () => {
      isActive = false;
      container.replaceChildren();
    };
  }, [blob]);

  if (hasFailed) {
    return <PreviewError fileName={fileName} />;
  }

  return (
    <div className="h-full overflow-auto rounded-2xl bg-muted/40 p-3 sm:p-5">
      <div ref={containerRef} className="docx-preview-full" />
    </div>
  );
}

function PreviewContent({
  submission,
}: {
  submission: Pick<SubmissionDetail, 'id' | 'fileName' | 'mimeType'>;
}) {
  const preview = useSubmissionPreview(submission.id, submission.mimeType);

  if (preview.status === 'loading') {
    return (
      <div
        role="status"
        className="flex h-full items-center justify-center gap-2 rounded-2xl bg-muted/40 text-sm text-muted-foreground"
      >
        <Spinner className="size-4" aria-hidden="true" />
        Loading resume preview
      </div>
    );
  }
  if (preview.status === 'error') {
    return <PreviewError fileName={submission.fileName} />;
  }
  if (preview.kind === 'pdf') {
    return (
      <iframe
        src={`${preview.url}#view=FitH`}
        title={`Resume preview: ${submission.fileName}`}
        className="h-full w-full rounded-2xl border-0 bg-card"
      />
    );
  }
  return <FullDocxPreview blob={preview.blob} fileName={submission.fileName} />;
}

export function ResumePreviewPanel({
  submission,
}: {
  submission: Pick<SubmissionDetail, 'id' | 'fileName' | 'mimeType'>;
}) {
  const isPdf = submission.mimeType === PDF_MIME_TYPE;
  const previewLabel = isPdf ? 'PDF preview' : 'Word preview';

  return (
    <details
      open
      className="group rounded-3xl bg-card/55 p-3 shadow-lg shadow-midnight/5 backdrop-blur sm:p-4 lg:sticky lg:top-4"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/40 lg:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <FileTextIcon className="size-4 shrink-0 text-cerulean" aria-hidden="true" />
          <span className="truncate">{submission.fileName}</span>
        </span>
        <span className="shrink-0 text-xs font-medium text-muted-foreground group-open:hidden">
          Show preview
        </span>
        <span className="hidden shrink-0 text-xs font-medium text-muted-foreground group-open:inline">
          Hide preview
        </span>
      </summary>

      <div className="mt-3 flex flex-col gap-3 lg:mt-0">
        <div className="hidden items-center justify-between gap-3 px-1 lg:flex">
          <span className="inline-flex min-w-0 items-center gap-2 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm shadow-midnight/5">
            <FileTextIcon className="size-3.5 shrink-0 text-cerulean" aria-hidden="true" />
            <span className="truncate font-mono">{submission.fileName}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <LockIcon className="size-3.5" aria-hidden="true" />
            {previewLabel} · private
          </span>
        </div>

        <div className="h-[65vh] min-h-[24rem] overflow-hidden rounded-2xl bg-card shadow-sm shadow-midnight/10 lg:h-[calc(100vh-10rem)] lg:min-h-[34rem]">
          <PreviewContent submission={submission} />
        </div>
      </div>
    </details>
  );
}
