import { z } from "zod";

const workflowResponseSchema = z.object({
  data: z.object({
    status: z.string(),
    outputs: z.record(z.string(), z.unknown()).nullable().optional(),
    error: z.string().nullable().optional(),
  }),
});

export type DifyWorkflowInputs = Record<string, unknown>;

export type DifyWorkflowResult = {
  outputs: Record<string, unknown>;
  rawResponseText: string;
  parsedResponse: unknown;
};

export async function runDifyWorkflow(inputs: DifyWorkflowInputs): Promise<DifyWorkflowResult> {
  const apiKey = process.env.DIFY_API_KEY;
  const endpoint = resolveDifyWorkflowEndpoint();

  if (!apiKey) {
    throw new Error("DIFY_API_KEY is required.");
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs,
      response_mode: "streaming",
      user: process.env.DIFY_USER ?? "topic-radar-worker",
    }),
  });

  const responseText = await response.text();

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(
        "Dify API key is invalid. In Dify, open the published Workflow app, go to API Access, and use that app's API Key in DIFY_API_KEY.",
      );
    }

    throw new Error(`Dify workflow request failed: ${response.status} ${response.statusText}\n${responseText}`);
  }

  const parsedResponse = parseDifyResponse(responseText);
  const parsed = workflowResponseSchema.parse(parsedResponse);

  if (parsed.data.status !== "succeeded") {
    throw new Error(`Dify workflow failed: ${parsed.data.error ?? parsed.data.status}`);
  }

  if (!parsed.data.outputs) {
    throw new Error(`Dify workflow succeeded but returned no outputs.\n${responseText}`);
  }

  return {
    outputs: parsed.data.outputs,
    rawResponseText: responseText,
    parsedResponse,
  };
}

function parseDifyResponse(responseText: string): unknown {
  const trimmed = responseText.trim();

  if (!trimmed.startsWith("data:")) {
    return JSON.parse(trimmed);
  }

  const events = parseServerSentEvents(trimmed);
  const eventWithResult = [...events].reverse().find((event) => {
    const parsed = safeJsonParse(event);
    return hasWorkflowResult(parsed);
  });

  if (eventWithResult) {
    return JSON.parse(eventWithResult);
  }

  const finishedEvent = [...events].reverse().find((event) => {
    const parsed = safeJsonParse(event);
    return isRecord(parsed) && (parsed.event === "workflow_finished" || parsed.event === "message_end");
  });

  if (finishedEvent) {
    return JSON.parse(finishedEvent);
  }

  if (events.length === 0) {
    throw new Error(`Dify returned an empty event stream: ${responseText}`);
  }

  return JSON.parse(events[events.length - 1]);
}

function parseServerSentEvents(responseText: string): string[] {
  return responseText
    .split(/\n\n+/)
    .map((event) =>
      event
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice("data:".length).trim())
        .join("\n"),
    )
    .filter((data) => data.length > 0 && data !== "[DONE]");
}

function hasWorkflowResult(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.data)) {
    return false;
  }

  return isRecord(value.data.outputs) && typeof value.data.outputs.result === "string";
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resolveDifyWorkflowEndpoint(): string {
  const configured = process.env.DIFY_WORKFLOW_URL ?? process.env.DIFY_API_URL;

  if (!configured) {
    throw new Error("DIFY_WORKFLOW_URL is required. Use https://your-dify-domain/v1/workflows/run.");
  }

  const url = new URL(configured);

  if (url.pathname.includes("/workflows/run")) {
    return url.toString();
  }

  if (url.pathname.includes("/chat/")) {
    return new URL("/v1/workflows/run", url.origin).toString();
  }

  if (url.pathname === "/" || url.pathname === "") {
    return new URL("/v1/workflows/run", url.origin).toString();
  }

  return url.toString();
}
