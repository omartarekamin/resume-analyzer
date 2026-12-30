'use client';

import { useEffect, useRef, useState } from 'react';
import { FileTextIcon } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import type { SubmissionListItem } from '@/lib/schemas';
import { cn } from '@/lib/utils';
import { useSubmissionPreview } from '../hooks/use-submission-preview';

function sanitizeRenderedDocx(container: HTMLElement): void {
  for (const element of container.querySelectorAll('script, iframe, object, embed')) {
    element.remove();
  }

  for (const element of container.querySelectorAll('*')) {
    for (const attribute of Array.from(element.attributes)) {
      const name = attribute.name.toLowerCase();
      if (name.startsWith('on') || name === 'srcdoc') {
        element.removeAttribute(attribute.name);
      }
    }
    if (element instanceof HTMLAnchorElement) {
      const href = element.getAttribute('href');
      if (href !== null && !isSafeLink(href)) {
        element.removeAttribute('href');
      }
    }
  }
}

function isSafeLink(href: string): boolean {
  try {
    const url = new URL(href, window.location.origin);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function PreviewPlaceholder({ toneClassName }: { toneClassName: string }) {
  return (
    <div
      className={cn(
        'relative flex h-32 items-center justify-center overflow-hidden rounded-2xl p-4',
        toneClassName,
      )}
    >
      <div
        className="flex h-full w-3/5 flex-col gap-2 rounded-lg bg-card p-3 shadow-sm shadow-midnight/10"
        aria-hidden="true"
      >
        <div className="h-2 w-1/2 rounded-full bg-midnight" />
        <div className="h-1.5 w-2/3 rounded-full bg-midnight/20" />
        <div className="mt-1 grid flex-1 grid-cols-2 gap-2 overflow-hidden">
          <div className="flex flex-col gap-1.5">
            <div className="h-1.5 w-full rounded-full bg-midnight/15" />
            <div className="h-1.5 w-5/6 rounded-full bg-midnight/15" />
            <div className="h-1.5 w-full rounded-full bg-midnight/15" />
            <div className="h-1.5 w-2/3 rounded-full bg-midnight/15" />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="h-1.5 w-3/4 rounded-full bg-midnight/15" />
            <div className="h-1.5 w-full rounded-full bg-midnight/15" />
            <div className="h-1.5 w-5/6 rounded-full bg-midnight/15" />
            <div className="h-1.5 w-1/2 rounded-full bg-midnight/15" />
          </div>
        </div>
      </div>
      <span
        className="absolute right-2.5 bottom-2.5 flex size-6 items-center justify-center rounded-full bg-card shadow-sm shadow-midnight/10"
        aria-hidden="true"
      >
        <Spinner className="size-3.5 text-cerulean" />
      </span>
      <span className="sr-only">Loading resume preview</span>
    </div>
  );
}

function PreviewError({ fileName, toneClassName }: { fileName: string; toneClassName: string }) {
  return (
    <div
      className={cn(
        'flex h-32 flex-col items-center justify-center gap-1.5 rounded-2xl px-4 text-center',
        toneClassName,
      )}
    >
      <FileTextIcon className="size-5 text-midnight/70" aria-hidden="true" />
      <p className="text-xs font-semibold text-foreground">Preview unavailable</p>
      <p className="max-w-full truncate font-mono text-[10px] text-muted-foreground">{fileName}</p>
    </div>
  );
}

function DocxPreview({
  blob,
  fileName,
  toneClassName,
}: {
  blob: Blob;
  fileName: string;
  toneClassName: string;
}) {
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
          inWrapper: false,
          ignoreWidth: true,
          ignoreHeight: true,
          breakPages: false,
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
    return <PreviewError fileName={fileName} toneClassName={toneClassName} />;
  }

  return (
    <div
      className={cn('pointer-events-none h-32 overflow-hidden rounded-2xl p-2.5', toneClassName)}
      aria-hidden="true"
    >
      <div className="h-full overflow-hidden rounded-xl bg-card p-2 shadow-sm shadow-midnight/10">
        <div ref={containerRef} className="docx-preview-thumbnail h-full overflow-hidden" />
      </div>
    </div>
  );
}

export function SubmissionPreview({
  submission,
  toneClassName,
}: {
  submission: Pick<SubmissionListItem, 'id' | 'fileName' | 'mimeType'>;
  toneClassName: string;
}) {
  const preview = useSubmissionPreview(submission.id, submission.mimeType);

  if (preview.status === 'loading') {
    return <PreviewPlaceholder toneClassName={toneClassName} />;
  }
  if (preview.status === 'error') {
    return <PreviewError fileName={submission.fileName} toneClassName={toneClassName} />;
  }
  if (preview.kind === 'pdf') {
    return (
      <div
        className={cn('pointer-events-none h-32 overflow-hidden rounded-2xl p-2', toneClassName)}
        aria-hidden="true"
      >
        <div className="h-full w-full overflow-hidden rounded-xl bg-card shadow-sm shadow-midnight/10">
          <iframe
            src={`${preview.url}#page=1&view=FitH&toolbar=0&navpanes=0&scrollbar=0`}
            title={`Resume preview: ${submission.fileName}`}
            tabIndex={-1}
            className="h-[calc(100%+0.75rem)] w-[calc(100%+0.75rem)] border-0 bg-card"
          />
        </div>
      </div>
    );
  }
  return (
    <DocxPreview blob={preview.blob} fileName={submission.fileName} toneClassName={toneClassName} />
  );
}
