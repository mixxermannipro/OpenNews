import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../shell/ErrorBoundary';

function ExplodingChild({ shouldThrow, message }: { shouldThrow: boolean; message?: string }) {
  if (shouldThrow) {
    throw new Error(message ?? 'Synthetic render failure');
  }
  return <div data-testid="healthy-child">Ansicht geladen</div>;
}

describe('ErrorBoundary', () => {
  it('catches child render errors, renders inline fallback, and recovers on retry', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onDismiss = vi.fn();

    const { rerender } = render(
      <ErrorBoundary inline resetKey="home" onDismiss={onDismiss}>
        <ExplodingChild shouldThrow={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Ansicht konnte nicht geladen werden')).toBeInTheDocument();

    // Update child to stop throwing and click retry
    rerender(
      <ErrorBoundary inline resetKey="home" onDismiss={onDismiss}>
        <ExplodingChild shouldThrow={false} />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(screen.getByTestId('healthy-child')).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('resets automatically when resetKey changes and supports onDismiss', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onDismiss = vi.fn();

    const { rerender } = render(
      <ErrorBoundary inline resetKey="tab-a" onDismiss={onDismiss}>
        <ExplodingChild shouldThrow={true} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Dismiss button triggers callback
    fireEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    // Re-trigger error and verify resetKey clears error state
    rerender(
      <ErrorBoundary inline resetKey="tab-b" onDismiss={onDismiss}>
        <ExplodingChild shouldThrow={false} />
      </ErrorBoundary>,
    );
    expect(screen.getByTestId('healthy-child')).toBeInTheDocument();

    consoleErrorSpy.mockRestore();
  });

  it('never logs a (placeholder) API key contained in the error message', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const placeholderKey = 'sk-test-placeholder-1234567890';

    render(
      <ErrorBoundary inline resetKey="secret-check">
        <ExplodingChild shouldThrow message={`Upstream rejected key ${placeholderKey}`} />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    // Scope to our own log line: React's dev-mode reporter also prints the
    // original message with a component stack, which is outside our control.
    const logged = consoleErrorSpy.mock.calls
      .filter((args) => String(args[0]).includes('OpenNews UI boundary'))
      .map((args) => args.map((a) => (a instanceof Error ? a.message : a)).join(' '))
      .join('\n');
    expect(logged).not.toContain(placeholderKey);
    expect(logged).toContain('[REDACTED]');
    consoleErrorSpy.mockRestore();
  });
});
