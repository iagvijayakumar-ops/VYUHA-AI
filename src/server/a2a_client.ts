import { RetrievedPassage } from './rag.ts';

export interface A2ASpecialistAssessment {
  specialist_status: 'evidence_verified' | 'conflict_detected' | 'insufficient_evidence' | 'service_unavailable';
  supports_topic: boolean;
  confidence_score: number;
  has_contradictions: boolean;
  contradiction_details: Array<{
    topic_area: string;
    source_a: string;
    claim_a: string;
    source_b: string;
    claim_b: string;
  }>;
  ambiguous_items: string[];
  verified_chunk_ids: string[];
  recommendation: string;
  summary: string;
  specialist_pid: number | null;
  main_app_pid: number;
  endpoint_url: string;
  timestamp: string;
  error?: string;
}

// Runtime toggle for Demo 6 ("A2A service unavailable") or live process state
let simulateA2AUnavailable = false;

export function setSimulateA2AUnavailable(unavailable: boolean) {
  simulateA2AUnavailable = unavailable;
}

export function getSimulateA2AUnavailable(): boolean {
  return simulateA2AUnavailable;
}

export async function checkA2ASpecialistHealth(): Promise<{
  healthy: boolean;
  url: string;
  specialist_pid: number | null;
  main_app_pid: number;
  protocol: string;
  error?: string;
}> {
  const baseUrl = process.env.A2A_SPECIALIST_URL || 'http://127.0.0.1:9000';
  if (simulateA2AUnavailable) {
    return {
      healthy: false,
      url: baseUrl,
      specialist_pid: null,
      main_app_pid: process.pid,
      protocol: 'A2A-1.0',
      error: 'A2A Specialist process stopped/disabled (Demo 6 simulation active)',
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${baseUrl}/.well-known/agent.json`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      return {
        healthy: false,
        url: baseUrl,
        specialist_pid: null,
        main_app_pid: process.pid,
        protocol: 'A2A-1.0',
        error: `HTTP ${res.status}`,
      };
    }
    const card = (await res.json()) as { pid?: number; protocolVersion?: string };
    return {
      healthy: true,
      url: baseUrl,
      specialist_pid: card.pid ?? null,
      main_app_pid: process.pid,
      protocol: card.protocolVersion || 'A2A-1.0',
    };
  } catch (err) {
    return {
      healthy: false,
      url: baseUrl,
      specialist_pid: null,
      main_app_pid: process.pid,
      protocol: 'A2A-1.0',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function invokeA2ASpecialist(params: {
  request_id: string;
  course_name: string;
  topic: string;
  proposed_claims: string[];
  evidence_passages: RetrievedPassage[];
  force_unavailable?: boolean;
}): Promise<A2ASpecialistAssessment> {
  const baseUrl = process.env.A2A_SPECIALIST_URL || 'http://127.0.0.1:9000';
  const endpointUrl = `${baseUrl}/a2a/tasks/send`;
  const timeoutMs = Number(process.env.A2A_TIMEOUT_SECONDS || 20) * 1000;

  if (simulateA2AUnavailable || params.force_unavailable) {
    return {
      specialist_status: 'service_unavailable',
      supports_topic: false,
      confidence_score: 0,
      has_contradictions: false,
      contradiction_details: [],
      ambiguous_items: ['A2A Course Evidence Specialist process was unreachable at ' + endpointUrl],
      verified_chunk_ids: [],
      recommendation: 'escalate_a2a_unavailable_to_teacher',
      summary: `A2A connection error: Specialist service at ${endpointUrl} timed out or is offline. Escalating job to mandatory Teacher Review rather than assuming approval.`,
      specialist_pid: null,
      main_app_pid: process.pid,
      endpoint_url: endpointUrl,
      timestamp: new Date().toISOString(),
      error: `ECONNREFUSED / Service Unavailable at ${endpointUrl}`,
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const rpcBody = {
      jsonrpc: '2.0',
      id: `a2a-req-${params.request_id}`,
      method: 'tasks/send',
      params: {
        id: params.request_id,
        message: {
          role: 'user',
          parts: [
            {
              type: 'data',
              data: {
                request_id: params.request_id,
                course_name: params.course_name,
                topic: params.topic,
                proposed_claims: params.proposed_claims,
                evidence_passages: params.evidence_passages,
              },
            },
          ],
        },
      },
    };

    const res = await fetch(endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-A2A-Request-ID': params.request_id,
      },
      body: JSON.stringify(rpcBody),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`A2A Specialist returned HTTP ${res.status}`);
    }

    const rpcResponse = (await res.json()) as {
      result?: {
        specialist_agent?: { pid?: number };
        artifacts?: Array<{ data?: Record<string, unknown> }>;
      };
      error?: { message?: string };
    };

    if (rpcResponse.error) {
      throw new Error(rpcResponse.error.message || 'Remote A2A JSON-RPC error');
    }

    const artifactData = rpcResponse.result?.artifacts?.[0]?.data as
      | Omit<A2ASpecialistAssessment, 'main_app_pid' | 'endpoint_url'>
      | undefined;

    if (!artifactData) {
      throw new Error('Malformed A2A response: missing evidence_assessment artifact');
    }

    return {
      ...artifactData,
      main_app_pid: process.pid,
      endpoint_url: endpointUrl,
    };
  } catch (err) {
    return {
      specialist_status: 'service_unavailable',
      supports_topic: false,
      confidence_score: 0,
      has_contradictions: false,
      contradiction_details: [],
      ambiguous_items: ['A2A Specialist connection failed or timed out.'],
      verified_chunk_ids: [],
      recommendation: 'escalate_a2a_unavailable_to_teacher',
      summary: `A2A Specialist unreachable (${err instanceof Error ? err.message : String(err)}). Escalating to mandatory Teacher Review.`,
      specialist_pid: null,
      main_app_pid: process.pid,
      endpoint_url: endpointUrl,
      timestamp: new Date().toISOString(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
