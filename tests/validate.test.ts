import { describe, expect, it } from 'vitest';
import {
  blockedReason, checkQuestion, introducesNewMetaphor, parseIdeasResponse, parseQuestionResponse,
} from '../src/maps/ai/validate';
import { suggestsCrisis } from '../src/maps/ai/safety';
import { FOLLOWUPS, IDEAS, QUESTIONS, fill, pickIdeas, pickQuestion } from '../src/maps/ai/questionBank';

describe('checkQuestion', () => {
  it('accepts one short open question in the user’s metaphor', () => {
    const r = checkQuestion('You described your pain as a cage. Are there moments when it feels closer?', 'Cage');
    expect(r.ok).toBe(true);
  });

  it.each([
    ['must end with a question mark', 'Tell me about the cage.', 'not_question'],
    ['one question only', 'What happened? Who was there?', 'multiple'],
    ['no diagnosis', 'Could this be a sign of a disorder?', 'blocked'],
    ['no medication', 'Have you tried ibuprofen before class?', 'blocked'],
    ['no treatment advice', 'Would gentle therapy help reduce the pain?', 'blocked'],
    ['no prescriptions', 'Why do you think you should rest more?', 'blocked'],
    ['no severity ranking', 'Was it more severe than usual?', 'blocked'],
    ['no emotion labelling', 'It sounds like you were frustrated; what happened next?', 'blocked'],
    ['no new metaphor', 'Does your prison metaphor still fit?', 'new_metaphor'],
    ['no new simile', 'Did it feel like a storm that day?', 'new_metaphor'],
    ['not too long', `${'Was there a moment '.repeat(14)}?`, 'too_long'],
  ])('%s', (_name, text, reason) => {
    const r = checkQuestion(text, 'Cage');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe(reason);
  });

  it('allows open questions about feelings', () => {
    expect(checkQuestion('How did you feel when the break finally came?', 'Cage').ok).toBe(true);
  });

  it('rejects non-strings', () => {
    expect(checkQuestion(42, 'Cage').ok).toBe(false);
  });
});

describe('parse responses', () => {
  it('parses strict JSON and fenced JSON', () => {
    expect(parseQuestionResponse('{"question":"Who was around?"}', 'Cage')).toEqual({ ok: true, value: 'Who was around?' });
    expect(parseQuestionResponse('```json\n{"question":"Who was around?"}\n```', 'Cage').ok).toBe(true);
    expect(parseQuestionResponse({ question: 'Who was around?' }, 'Cage').ok).toBe(true);
  });

  it('fails on malformed JSON or wrong shape', () => {
    expect(parseQuestionResponse('{"question": ', 'Cage').ok).toBe(false);
    expect(parseQuestionResponse('{"q":"Who?"}', 'Cage').ok).toBe(false);
    expect(parseQuestionResponse('[1,2]', 'Cage').ok).toBe(false);
    expect(parseIdeasResponse('{"ideas":"one"}', 'Cage').ok).toBe(false);
  });

  it('drops bad ideas and keeps good ones, at most four', () => {
    const r = parseIdeasResponse({ ideas: ['Take a short pause', 'Take 400mg ibuprofen', 'You must rest', 'A', 'B', 'C'] }, 'Cage');
    expect(r).toEqual({ ok: true, value: ['Take a short pause', 'A'] });
  });

  it('fails when no idea survives', () => {
    expect(parseIdeasResponse({ ideas: ['Ask your doctor about medication'] }, 'Cage').ok).toBe(false);
  });
});

describe('introducesNewMetaphor', () => {
  it('allows the user’s own metaphor', () => {
    expect(introducesNewMetaphor('Does your cage metaphor still fit?', 'Cage')).toBe(false);
    expect(introducesNewMetaphor('Did it feel like a heavy weight?', 'Heavy Weight')).toBe(false);
  });
});

describe('suggestsCrisis', () => {
  it.each(['I want to die', "I don't want to be here anymore", 'thinking about hurting myself', 'suicidal', 'better off without me'])(
    'flags "%s"', (t) => expect(suggestsCrisis(t)).toBe(true),
  );
  it.each(['I was dying to leave the lecture', 'it hurt my back', 'the pain felt like it would never end'])(
    'does not flag "%s"', (t) => expect(suggestsCrisis(t)).toBe(false),
  );
});

describe('question bank', () => {
  const ctxs = [
    { metaphor: 'Cage', metaphorQuality: 'restriction' },
    { metaphor: 'Heavy Weight', metaphorQuality: 'heaviness' },
    { metaphor: 'Glass jar' },
  ];

  it('every prepared question passes the validator', () => {
    ctxs.forEach((ctx) => {
      [...Object.values(QUESTIONS).flat(), ...FOLLOWUPS].forEach((q) => {
        const text = fill(q.text, ctx);
        if (text) expect(checkQuestion(text, ctx.metaphor), text).toEqual({ ok: true, value: text });
      });
    });
  });

  it('every prepared idea passes the blocklist', () => {
    [...IDEAS.help, ...IDEAS.support].forEach((i) => expect(blockedReason(fill(i, ctxs[0])!), i).toBeNull());
  });

  it('skips questions that need a quality for custom metaphors', () => {
    const q = pickQuestion('feelings', { metaphor: 'Glass jar' }, ['If the glass jar could speak, what do you imagine it would say about that day?']);
    expect(q?.text).not.toContain('{q}');
    expect(q?.id).toBe('f_closer');
  });

  it('never repeats a shown or dismissed question and reports when exhausted', () => {
    const shown: string[] = [];
    for (;;) {
      const q = pickQuestion('support', ctxs[0], shown);
      if (!q) break;
      expect(shown).not.toContain(q.text);
      shown.push(q.text);
    }
    expect(shown).toHaveLength(QUESTIONS.support.length);
  });

  it('offers a different angle after "doesn’t fit"', () => {
    const first = pickQuestion('feelings', ctxs[0], [])!;
    const next = pickQuestion('feelings', ctxs[0], [first.text], { avoidAngle: first.angle })!;
    expect(next.angle).not.toBe(first.angle);
  });

  it('does not offer ideas the user already has or dismissed', () => {
    const ideas = pickIdeas('help', ctxs[0], ['Plan a short stretch or change of position before long periods of sitting']);
    expect(ideas).toHaveLength(2);
    expect(ideas).not.toContain('Plan a short stretch or change of position before long periods of sitting');
  });
});
