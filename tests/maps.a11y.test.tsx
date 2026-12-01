import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useState } from 'react';
import MapsPage from '../src/components/maps/MapsPage';
import { SAMPLE_JOURNEYS } from '../src/maps/sampleJourneys';
import type { PastView } from '../src/types';

function Harness({ initial = 'constellation' as PastView }) {
  const [view, setView] = useState<PastView>(initial);
  // App renders every screen inside <main>.
  return (
    <main>
      <MapsPage
      pastJourneys={SAMPLE_JOURNEYS}
      pastView={view}
      onSetList={() => setView('list')}
      onSetConstellation={() => setView('constellation')}
      onBack={() => {}}
      onStartNew={() => {}}
      />
    </main>
  );
}

/** Axe without colour-contrast, which jsdom cannot compute (checked by hand in a browser). */
async function violations() {
  const result = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } });
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

const flush = () => act(() => new Promise((r) => setTimeout(r, 30)));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('maps page accessibility', () => {
  it('overview: stars are labelled buttons and there are no axe violations', async () => {
    render(<Harness />);
    expect(screen.getByRole('button', { name: /Cage, .* — open episode/ })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /— open episode/ })).toHaveLength(4);
    expect(await violations()).toEqual([]);
  });

  it('expanded episode and every panel have no axe violations', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /Cage, .* — open episode/ }));
    expect(await violations()).toEqual([]);

    const nodes = [
      /^Situation — recorded experience/,
      /^Explore my feelings — optional AI-assisted exploration/,
      /^What might help — personal strategies/,
    ];
    for (const name of nodes) {
      const [star] = screen.getAllByRole('button', { name });
      await user.click(star);
      await flush();
      expect(screen.getByRole('dialog')).toBeTruthy();
      expect(await violations(), String(name)).toEqual([]);
    }
  });

  it('list view has disclosure buttons and no axe violations', async () => {
    const user = userEvent.setup();
    render(<Harness initial="list" />);
    const toggles = screen.getAllByRole('button', { name: /Recorded experiences/ });
    expect(toggles[0].getAttribute('aria-expanded')).toBe('true');
    expect(toggles[1].getAttribute('aria-expanded')).toBe('false');
    await user.click(toggles[1]);
    expect(toggles[1].getAttribute('aria-expanded')).toBe('true');
    expect(await violations()).toEqual([]);
  });
});

describe('keyboard walkthrough', () => {
  it('Enter opens, focus moves into the panel, Escape returns focus then collapses', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const cage = screen.getByRole('button', { name: /Cage, .* — open episode/ });
    cage.focus();
    await user.keyboard('{Enter}');
    await flush();
    expect(document.activeElement?.textContent).toBe('Cage · Nov 18');

    const [situation] = screen.getAllByRole('button', { name: /^Situation — recorded experience/ });
    situation.focus();
    await user.keyboard('{Enter}');
    await flush();
    expect(situation.getAttribute('aria-pressed')).toBe('true');
    const dialog = screen.getByRole('dialog', { name: 'Situation' });
    expect(dialog.contains(document.activeElement)).toBe(true);

    await user.keyboard('{Escape}');
    await flush();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(situation);

    await user.keyboard('{Escape}');
    await flush();
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Cage, .* — open episode/);
  });

  it('Escape cancels an edit before closing the panel, and edits keep history', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /Cage, .* — open episode/ }));
    await user.click(screen.getAllByRole('button', { name: /^Feelings — recorded experience/ })[0]);
    const dialog = screen.getByRole('dialog', { name: 'Feelings' });

    await user.click(within(dialog).getByRole('button', { name: 'Edit' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Feelings' })).toBeTruthy();

    await user.click(within(dialog).getByRole('button', { name: 'Edit' }));
    const box = within(dialog).getByRole('textbox');
    await user.clear(box);
    await user.type(box, 'Trapped.');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('Trapped.')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: /Earlier wording · 1/ })).toBeTruthy();
  });

  it('tab order is canvas stars, then chip row, then panel', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /Cage, .* — open episode/ }));
    await user.click(screen.getAllByRole('button', { name: /^Situation — recorded experience/ })[0]);
    const [star, chip] = screen.getAllByRole('button', { name: /^People — recorded experience/ });
    const panelClose = screen.getByRole('button', { name: 'Close panel' });
    const follows = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(star, chip)).toBe(true);
    expect(follows(chip, panelClose)).toBe(true);
  });

  it('AI reflection: one labelled question, saving is opt-in and adds a star', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /Cage, .* — open episode/ }));
    await user.click(screen.getAllByRole('button', { name: /^Explore my feelings — optional/ })[0]);
    await flush();
    const dialog = screen.getByRole('dialog', { name: 'Explore my feelings' });
    // No endpoint in tests: the question comes from the prepared bank and is labelled as such.
    expect(within(dialog).getByText(/Prepared question/)).toBeTruthy();
    expect((within(dialog).getByRole('button', { name: 'Save reflection' }) as HTMLButtonElement).disabled).toBe(true);
    expect((within(dialog).getByRole('checkbox') as HTMLInputElement).checked).toBe(true);

    await user.type(within(dialog).getByRole('textbox'), 'Stay put.');
    await user.click(within(dialog).getByRole('button', { name: 'Save reflection' }));
    await flush();
    expect(screen.getByRole('dialog', { name: 'Exploring my feelings' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Saved reflection: Exploring my feelings' })).toBeTruthy();
    expect(await violations()).toEqual([]);
  });
});
