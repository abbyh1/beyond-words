/**
 * Conservative check for crisis or self-harm language in what the user wrote.
 * When it matches, no AI request is made and a calm support message is shown instead.
 * It errs towards showing the message; it is not a risk assessment.
 */
const CRISIS_PATTERNS: RegExp[] = [
  /\b(kill|killing|hurt|hurting|harm|harming|cut|cutting) (myself|me)\b/i,
  /\bself[- ]?harm/i,
  /\bsuicid\w*/i,
  /\b(end|ending|take|taking) my (own )?life\b/i,
  /\b(want|wanted|wanting|going) to die\b/i,
  /\b(don'?t|do not|didn'?t) want to (live|be alive|be here|exist|wake up)\b/i,
  /\bno (reason|point) (to|in) (live|living|going on)\b/i,
  /\bbetter off (dead|without me)\b/i,
  /\bnot worth living\b/i,
  /\boverdos\w*/i,
  /\bcan'?t go on\b/i,
];

export function suggestsCrisis(...texts: (string | undefined | null)[]): boolean {
  return texts.some((t) => !!t && CRISIS_PATTERNS.some((p) => p.test(t)));
}
