import {
  type AIConfigManager,
  type AIHostedAuthRequest,
  type AIHostedAuthResult,
  type AIHostedGatewayClient,
  type AIHostedGatewayOptions,
  type AIHostedInvokeRequest,
  type AIHostedInvokeSuccess,
  type AIInvokeResult,
  createAIConfigManager,
} from "@evergraytech/ai-config";

import { aiConfigAppDefinition } from "./aiConfig";

const AI_GATEWAY_BASE_URL = process.env.NEXT_PUBLIC_AI_GATEWAY_BASE_URL?.trim() ?? "";

/** Same key as `@evergraytech/ai-gateway/client`, so switching to that package keeps the identity. */
export const GATEWAY_CLIENT_ID_STORAGE_KEY = "evergray:ai-gateway:client-id";

let memoryClientId: string | null = null;

export function isAIConfigGatewayConfigured(): boolean {
  return Boolean(AI_GATEWAY_BASE_URL);
}

function createClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/**
 * Returns this browser's anonymous gateway client id, creating and persisting it on first use.
 * The gateway uses it for per-client rate limiting, so it must never be shared across visitors.
 * Falls back to an in-memory id when storage is unavailable.
 */
export function getGatewayClientId(): string {
  try {
    const stored = window.localStorage.getItem(GATEWAY_CLIENT_ID_STORAGE_KEY);
    if (stored) {
      return stored;
    }
    const created = createClientId();
    window.localStorage.setItem(GATEWAY_CLIENT_ID_STORAGE_KEY, created);
    return created;
  } catch {
    memoryClientId ??= createClientId();
    return memoryClientId;
  }
}

function trimTrailingSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const message =
      typeof payload?.message === "string"
        ? payload.message
        : `Gateway request failed with status ${response.status}.`;

    const error = new Error(message) as Error & {
      status?: number;
      code?: string;
      category?: string;
      retryable?: boolean;
      details?: Record<string, string | number | boolean | null | undefined>;
    };

    error.status = response.status;
    error.code = typeof payload?.code === "string" ? payload.code : undefined;
    error.category = typeof payload?.category === "string" ? payload.category : undefined;
    error.retryable = typeof payload?.retryable === "boolean" ? payload.retryable : undefined;
    error.details = typeof payload?.details === "object" ? payload.details : undefined;

    throw error;
  }

  return payload as T;
}

type GatewayErrorShape = Error & {
  status?: number;
  code?: string;
  category?: string;
  retryable?: boolean;
  details?: Record<string, string | number | boolean | null | undefined>;
};

function createHostedGatewayClient(): { clientId: string; gateway: AIHostedGatewayClient } {
  const baseUrl = trimTrailingSlash(AI_GATEWAY_BASE_URL);
  const clientId = getGatewayClientId();

  return {
    clientId,
    gateway: {
      authenticate: async ({
        appId,
        clientId: authClientId,
      }: AIHostedAuthRequest): Promise<AIHostedAuthResult> => {
        const response = await fetch(`${baseUrl}/auth`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ appId, clientId: authClientId }),
        });

        return parseJsonResponse(response);
      },
      invoke: async ({
        token,
        provider,
        model,
        credential,
        input,
        stream,
      }: AIHostedInvokeRequest): Promise<AIHostedInvokeSuccess> => {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        };

        if (credential) {
          headers["X-EG-AI-Provider-Credential"] = credential;
        }

        const response = await fetch(`${baseUrl}/ai`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...(provider ? { provider } : {}),
            ...(model ? { model } : {}),
            input,
            stream: Boolean(stream),
          }),
        });

        return parseJsonResponse(response);
      },
    },
  };
}

let aiConfigManager: AIConfigManager | null = null;

/**
 * Manager options for ai-config. Without a configured gateway base URL there is no hosted
 * gateway, and ai-config shows its own setup-required state. Call only in the browser,
 * because the client id comes from local storage.
 */
export function getAIConfigManagerOptions(): { hostedGateway?: AIHostedGatewayOptions } {
  return isAIConfigGatewayConfigured() ? { hostedGateway: createHostedGatewayClient() } : {};
}

export function getAIConfigManager(): AIConfigManager {
  aiConfigManager ??= createAIConfigManager({
    appDefinition: aiConfigAppDefinition,
    ...getAIConfigManagerOptions(),
  });

  return aiConfigManager;
}

export async function invokeConfiguredAI(
  input: string,
  category?: string,
): Promise<AIInvokeResult> {
  return getAIConfigManager().invoke({ input, ...(category ? { category } : {}) });
}
