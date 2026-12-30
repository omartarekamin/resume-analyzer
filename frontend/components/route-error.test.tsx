// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouteError } from './route-error';
import { RouteLoading } from './route-loading';

afterEach(() => {
  cleanup();
});

describe('RouteLoading', () => {
  it('renders a labelled loading state', () => {
    const html = renderToStaticMarkup(<RouteLoading label="Loading dashboard" />);

    expect(html).toContain('role="status"');
    expect(html).toContain('Loading dashboard');
    expect(renderToStaticMarkup(<RouteLoading />)).toContain('Loading');
  });
});

describe('RouteError', () => {
  it('renders the title, description and reset button', () => {
    const reset = vi.fn();
    render(<RouteError title="Something went wrong" description="Try again." onReset={reset} />);

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeTruthy();
    expect(screen.getByText('Try again.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reset).toHaveBeenCalledOnce();
  });
});
