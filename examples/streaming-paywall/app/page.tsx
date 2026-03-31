'use client';

/**
 * Streaming AI Paywall Example
 *
 * Demonstrates:
 * - useEntitlement to gate a streaming AI response
 * - Manual payment flow via useMainlayer
 * - Consuming a server-sent event stream post-payment
 */

import { useEntitlement } from '@mainlayer/vercel-ai/hooks';
import { useState, useRef } from 'react';

const RESOURCE_ID = process.env['NEXT_PUBLIC_MAINLAYER_RESOURCE_ID'] ?? 'res_premium_stream';
const USER_WALLET = process.env['NEXT_PUBLIC_USER_WALLET'] ?? 'wallet_demo_user';

export default function StreamingPaywallPage(): JSX.Element {
  const { hasAccess, loading, pay } = useEntitlement(RESOURCE_ID, USER_WALLET);

  const [isPaying, setIsPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [streamContent, setStreamContent] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [topic, setTopic] = useState('the future of AI payments');
  const abortRef = useRef<AbortController | null>(null);

  const handlePay = async (): Promise<void> => {
    setIsPaying(true);
    setPayError(null);
    try {
      await pay();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setIsPaying(false);
    }
  };

  const handleStream = async (): Promise<void> => {
    if (abortRef.current) {
      abortRef.current.abort();
    }

    const controller = new AbortController();
    abortRef.current = controller;

    setStreamContent('');
    setIsStreaming(true);

    try {
      const res = await fetch(
        `/api/stream?topic=${encodeURIComponent(topic)}`,
        {
          headers: { 'x-payer-wallet': USER_WALLET },
          signal: controller.signal,
        },
      );

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? `Stream failed: ${res.status}`);
      }

      if (!res.body) throw new Error('No response body');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setStreamContent((prev) => prev + decoder.decode(value, { stream: true }));
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setPayError(err instanceof Error ? err.message : 'Stream error');
      }
    } finally {
      setIsStreaming(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Checking access...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="mb-2 text-2xl font-bold">Premium AI Analysis</h1>
      <p className="mb-8 text-gray-600">
        Get in-depth AI-generated analysis on any topic, gated by Mainlayer.
      </p>

      {!hasAccess ? (
        <div className="rounded-xl border border-gray-200 p-8 text-center">
          <p className="mb-4 text-gray-700">
            This content requires payment. Unlock access to start streaming.
          </p>

          {payError && (
            <p className="mb-4 rounded bg-red-50 px-4 py-2 text-sm text-red-600">{payError}</p>
          )}

          <button
            onClick={handlePay}
            disabled={isPaying}
            className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isPaying ? 'Processing payment...' : 'Unlock Streaming Access'}
          </button>

          <p className="mt-3 text-xs text-gray-400">
            Powered by{' '}
            <a href="https://mainlayer.xyz" className="underline">
              Mainlayer
            </a>
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="inline-block rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
              Access granted
            </span>
          </div>

          <div className="flex gap-3">
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Enter a topic..."
              className="flex-1 rounded-lg border px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleStream}
              disabled={isStreaming || !topic.trim()}
              className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {isStreaming ? 'Streaming...' : 'Generate'}
            </button>
          </div>

          {streamContent && (
            <div className="rounded-xl bg-gray-50 p-6 text-sm leading-relaxed text-gray-800 whitespace-pre-wrap">
              {streamContent}
              {isStreaming && (
                <span className="ml-1 inline-block h-4 w-0.5 animate-pulse bg-gray-500" />
              )}
            </div>
          )}

          {payError && (
            <p className="rounded bg-red-50 px-4 py-2 text-sm text-red-600">{payError}</p>
          )}
        </div>
      )}
    </div>
  );
}
