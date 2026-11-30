import { beforeEach, describe, expect, it, vi } from 'vitest';

// No network: the SDK client is replaced with a stub whose reply each test sets.
const create = vi.fn();
vi.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error { status?: number }
  class RateLimitError extends APIError {}
  class Anthropic {
    static APIError = APIError;
    static RateLimitError = RateLimitError;
    beta = { messages: { create } };
  }
  return { default: Anthropic };
});

const { handleReflect, sanitiseRequest } = await import('../server/reflect');

const ENV = { ANTHROPIC_API_KEY: 'test-key' };
const base = {
  mode: 'question',
  topic: 'feelings',
  metaphor: 'Cage',
  metaphorQuality: 'restriction',
  recordedExcerpts: [{ key: 'feelings', text: 'Trapped, and a little embarrassed.' }],
  thread: [],
  dismissedQuestions: [],
};
const reply = (text: string) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });

beforeEach(() => { create.mockReset(); });

describe('sanitiseRequest', () => {
  it('rejects unknown modes, topics and missing metaphors', () => {
    expect(sanitiseRequest({ ...base, mode: 'chat' })).toBeNull();
    expect(sanitiseRequest({ ...base, topic: 'diagnosis' })).toBeNull();
    expect(sanitiseRequest({ ...base, metaphor: '' })).toBeNull();
    expect(sanitiseRequest('nope')).toBeNull();
  });

  it('keeps only allowed fields within size limits', () => {
    const r = sanitiseRequest({
      ...base,
      recordedExcerpts: [{ key: 'feelings', text: 'x'.repeat(5000) }, { key: 'password', text: 'no' }],
      thread: Array.from({ length: 10 }, (_, i) => ({ question: `q${i}?`, answer: 'a' })),
      extra: 'dropped',
    })!;
    expect(r.recordedExcerpts).toHaveLength(1);
    expect(r.recordedExcerpts[0].text).toHaveLength(600);
    expect(r.thread).toHaveLength(3);
    expect(r).not.toHaveProperty('extra');
  });
});

describe('handleReflect', () => {
  it('returns 503 without an API key and never calls the model', async () => {
    expect((await handleReflect(base, {})).status).toBe(503);
    expect(create).not.toHaveBeenCalled();
  });

  it('returns a validated question', async () => {
    create.mockResolvedValue(reply('{"question":"When does the cage feel closest?"}'));
    const r = await handleReflect(base, ENV);
    expect(r).toEqual({ status: 200, body: { question: 'When does the cage feel closest?' } });
    const params = create.mock.calls[0][0];
    expect(params.output_config.format.type).toBe('json_schema');
    expect(params.system).toContain('Never');
    expect(params.messages[0].content).toContain('<person_writing>');
  });

  it('rejects diagnostic or prescriptive replies', async () => {
    create.mockResolvedValue(reply('{"question":"Could this be an anxiety disorder?"}'));
    expect((await handleReflect(base, ENV)).status).toBe(502);
    create.mockResolvedValue(reply('{"question":"You should rest more."}'));
    expect((await handleReflect(base, ENV)).status).toBe(502);
  });

  it('filters ideas and fails when none survive', async () => {
    create.mockResolvedValue(reply('{"ideas":["Bring a cushion to long classes","Take 200mg ibuprofen"]}'));
    expect(await handleReflect({ ...base, mode: 'ideas', topic: 'help' }, ENV)).toEqual({ status: 200, body: { ideas: ['Bring a cushion to long classes'] } });
    create.mockResolvedValue(reply('{"ideas":["Ask about medication"]}'));
    expect((await handleReflect({ ...base, mode: 'ideas', topic: 'help' }, ENV)).status).toBe(502);
  });

  it('treats a refusal as no question', async () => {
    create.mockResolvedValue({ stop_reason: 'refusal', content: [] });
    expect((await handleReflect(base, ENV)).status).toBe(502);
  });

  it('answers crisis language without calling the model', async () => {
    const r = await handleReflect({ ...base, thread: [{ question: 'What else?', answer: "I don't want to be here anymore" }] }, ENV);
    expect(r).toEqual({ status: 200, body: { crisis: true } });
    expect(create).not.toHaveBeenCalled();
  });

  it('maps upstream errors to 502', async () => {
    create.mockImplementation(async () => { throw new Error('network'); });
    expect((await handleReflect(base, ENV)).status).toBe(502);
  });
});
