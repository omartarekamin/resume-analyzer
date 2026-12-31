import { EventEmitter } from 'node:events';
import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createConcurrencyGate } from './concurrency.js';

const req = {} as unknown as Request;

function createResponse() {
  const emitter = new EventEmitter();
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const setHeader = vi.fn();
  const res = Object.assign(emitter, { status, setHeader }) as unknown as Response & EventEmitter;
  return { res, emitter, status, setHeader, json };
}

describe('createConcurrencyGate', () => {
  it('allows work up to the limit and rejects excess requests with 503', () => {
    const gate = createConcurrencyGate({ maxConcurrent: 1, message: 'Busy right now.' });
    const first = createResponse();
    const second = createResponse();
    const firstNext = vi.fn();
    const secondNext = vi.fn();

    gate(req, first.res, firstNext as NextFunction);
    gate(req, second.res, secondNext as NextFunction);

    expect(firstNext).toHaveBeenCalledOnce();
    expect(secondNext).not.toHaveBeenCalled();
    expect(second.setHeader).toHaveBeenCalledWith('Retry-After', '10');
    expect(second.status).toHaveBeenCalledWith(503);
    expect(second.json).toHaveBeenCalledWith({
      error: { code: 'SERVER_BUSY', message: 'Busy right now.' },
    });
  });

  it('releases a slot on finish and ignores the duplicate close event', () => {
    const gate = createConcurrencyGate({ maxConcurrent: 1, message: 'Busy right now.' });
    const first = createResponse();
    const second = createResponse();
    const third = createResponse();
    const secondNext = vi.fn();
    const thirdNext = vi.fn();

    gate(req, first.res, vi.fn() as NextFunction);
    first.emitter.emit('finish');
    first.emitter.emit('close');
    gate(req, second.res, secondNext as NextFunction);
    gate(req, third.res, thirdNext as NextFunction);

    expect(secondNext).toHaveBeenCalledOnce();
    expect(thirdNext).not.toHaveBeenCalled();
    expect(third.status).toHaveBeenCalledWith(503);
  });

  it('releases a slot when the client closes the connection early', () => {
    const gate = createConcurrencyGate({ maxConcurrent: 1, message: 'Busy right now.' });
    const first = createResponse();
    const second = createResponse();
    const secondNext = vi.fn();

    gate(req, first.res, vi.fn() as NextFunction);
    first.emitter.emit('close');
    gate(req, second.res, secondNext as NextFunction);

    expect(secondNext).toHaveBeenCalledOnce();
  });
});
