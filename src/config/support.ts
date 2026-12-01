/**
 * Shown, without any AI, when what someone writes suggests they may be in crisis.
 * Edit this list for the study's region and ethics approval.
 */
export interface SupportResource {
  name: string;
  detail: string;
  href?: string;
}

export const SUPPORT_MESSAGE = {
  title: 'You don’t have to hold this alone',
  body: 'It sounds like things may be really hard right now. If you’re thinking about hurting yourself or feel unsafe, please reach out to someone who can help today.',
  resources: [
    { name: '988 Suicide & Crisis Lifeline (US)', detail: 'Call or text 988, any time', href: 'tel:988' },
    { name: 'Crisis Text Line (US)', detail: 'Text HOME to 741741', href: 'sms:741741' },
    { name: 'Emergency services', detail: 'Call 911 (US) or your local emergency number', href: 'tel:911' },
    { name: 'Outside the US', detail: 'Find a helpline near you at findahelpline.com', href: 'https://findahelpline.com' },
  ] as SupportResource[],
  footnote: 'AI exploration is paused for this reflection. Your words have not been sent anywhere.',
};
