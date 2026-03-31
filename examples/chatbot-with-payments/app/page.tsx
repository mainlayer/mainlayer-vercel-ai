'use client';

/**
 * AI Chatbot with Mainlayer Payment Paywall
 *
 * Demonstrates:
 * - useChat from Vercel AI SDK for streaming messages
 * - useEntitlement to gate premium chat features
 * - Mainlayer payment flow triggered from the UI
 */

import { useChat } from 'ai/react';
import { useEntitlement } from '@mainlayer/vercel-ai/hooks';
import { useState } from 'react';

// Replace with your resource ID and the signed-in user's wallet address
const PREMIUM_RESOURCE_ID = process.env['NEXT_PUBLIC_PREMIUM_RESOURCE_ID'] ?? 'res_premium_chat';
const USER_WALLET = process.env['NEXT_PUBLIC_USER_WALLET'] ?? 'wallet_demo_user';

export default function ChatPage(): JSX.Element {
  const { hasAccess, loading: entitlementLoading, pay } = useEntitlement(
    PREMIUM_RESOURCE_ID,
    USER_WALLET,
  );

  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat({
    api: '/api/chat',
  });

  const [isPaying, setIsPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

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

  if (entitlementLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-500">Checking access...</p>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
        <div className="max-w-md text-center">
          <h1 className="mb-2 text-2xl font-bold">Premium AI Chat</h1>
          <p className="mb-6 text-gray-600">
            Unlock access to the AI chatbot with tool-use capabilities powered by Mainlayer.
          </p>

          {payError && (
            <p className="mb-4 rounded bg-red-50 px-4 py-2 text-sm text-red-600">{payError}</p>
          )}

          <button
            onClick={handlePay}
            disabled={isPaying}
            className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isPaying ? 'Processing...' : 'Unlock Access'}
          </button>

          <p className="mt-3 text-xs text-gray-400">
            Powered by{' '}
            <a href="https://mainlayer.xyz" className="underline">
              Mainlayer
            </a>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="border-b px-6 py-4">
        <h1 className="text-lg font-semibold">AI Chat with Mainlayer Tools</h1>
        <p className="text-xs text-green-600">Access granted</p>
      </header>

      {/* Messages */}
      <main className="flex-1 overflow-y-auto px-6 py-4">
        <div className="mx-auto max-w-2xl space-y-4">
          {messages.length === 0 && (
            <p className="text-center text-gray-400">
              Ask me to find a weather API, check your access, or pay for premium data.
            </p>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                  message.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-900'
                }`}
              >
                {message.content}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-gray-100 px-4 py-2 text-sm text-gray-400">
                Thinking...
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Input */}
      <footer className="border-t px-6 py-4">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-2xl gap-3"
        >
          <input
            value={input}
            onChange={handleInputChange}
            placeholder='Try "Find a weather API" or "Do I have access to res_123?"'
            className="flex-1 rounded-lg border px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </footer>
    </div>
  );
}
