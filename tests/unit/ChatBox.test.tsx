// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createValueStore } from '../../src/app/gameStore';
import { NO_COMPANY, type ChatLine, type CompanyView } from '../../src/net/CompanyView';
import { ChatBox } from '../../src/ui/components/ChatBox';

afterEach(cleanup);

const TI = { seat: 0, name: 'Tí', away: false, me: true };
const NA = { seat: 1, name: 'Na', away: false, me: false };
const ROOM: CompanyView = { ...NO_COMPANY, phase: 'together', code: 'K7MWQ', members: [TI, NA] };
const line = (id: number, text: string, me = false): ChatLine => ({
  id,
  seat: me ? 0 : 1,
  name: me ? 'Tí' : 'Na',
  text,
  me,
});

function open(first: CompanyView = ROOM, sent = true) {
  const company = createValueStore<CompanyView>(first);
  const onSay = vi.fn(() => sent);
  render(
    <>
      <ChatBox source={company} onSay={onSay} />
      <button type="button">Tạm dừng</button>
    </>,
  );
  const tell = (view: Partial<CompanyView>): void => {
    act(() => {
      company.set({ ...ROOM, ...view });
    });
  };
  const field = (): HTMLInputElement | null => screen.queryByRole('textbox');
  /** Enter, wherever the keys go right now. */
  const enter = (): void => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Enter' });
  };
  const write = (text: string): void => {
    const input = field();
    if (!input) throw new Error('Nothing to write on');
    fireEvent.change(input, { target: { value: text } });
    fireEvent.submit(input);
  };
  return { onSay, tell, field, enter, write };
}

describe('talking to the room while playing', () => {
  it('is nothing at all for whoever plays alone', () => {
    const { field, enter } = open(NO_COMPANY);
    expect(screen.queryByRole('log')).toBeNull();
    enter();
    expect(field()).toBeNull();
  });

  it('shows the last things that were said, with who said them', () => {
    const { tell } = open();
    expect(screen.getByRole('log').children).toHaveLength(0);
    tell({ lines: [line(1, 'ra đình chơi đi'), line(2, 'đợi tí', true)] });
    const shown = [...screen.getByRole('log').children].map(({ textContent }) => textContent);
    expect(shown).toEqual(['Na: ra đình chơi đi', 'Tí: đợi tí']);
    // Only the last few while playing: the village is to be seen.
    tell({
      lines: Array.from({ length: 12 }, (_, index) => line(index + 1, `câu ${String(index)}`)),
    });
    expect(screen.getByRole('log').children).toHaveLength(4);
    expect(screen.getByRole('log').lastElementChild?.textContent).toBe('Na: câu 11');
  });

  it('opens a line to write on with Enter, sends it with Enter, and is out of the way again', () => {
    const { onSay, field, enter, write } = open();
    expect(field()).toBeNull();
    expect(screen.getByText('trò chuyện')).toBeTruthy();
    enter();
    expect(document.activeElement).toBe(field());
    write('Na ơi');
    expect(onSay).toHaveBeenCalledWith('Na ơi');
    expect(field()).toBeNull();
    // The next one begins empty.
    enter();
    expect(field()?.value).toBe('');
  });

  it('shows more of what was said while somebody writes', () => {
    const { tell, enter } = open();
    tell({
      lines: Array.from({ length: 12 }, (_, index) => line(index + 1, `câu ${String(index)}`)),
    });
    enter();
    expect(screen.getByRole('log').children).toHaveLength(8);
  });

  it('closes without a word on an empty line, on Escape, and when the keys go elsewhere', () => {
    const { onSay, field, enter, write } = open();
    enter();
    write('   ');
    expect(field()).toBeNull();
    enter();
    fireEvent.change(field() ?? document.body, { target: { value: 'thôi' } });
    fireEvent.keyDown(field() ?? document.body, { key: 'Escape' });
    expect(field()).toBeNull();
    enter();
    // What was begun is still there.
    expect(field()?.value).toBe('thôi');
    fireEvent.blur(field() ?? document.body);
    expect(field()).toBeNull();
    expect(onSay).not.toHaveBeenCalled();
  });

  it('keeps what could not be sent, and says so', () => {
    const { onSay, field, enter, write } = open(ROOM, false);
    enter();
    write('nhanh quá');
    expect(onSay).toHaveBeenCalledOnce();
    expect(field()?.value).toBe('nhanh quá');
    expect(screen.getByRole('status').textContent).toContain('Chưa gửi được');
    fireEvent.change(field() ?? document.body, { target: { value: 'nhanh quá!' } });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('leaves Enter to a button that has the keys', () => {
    const { field } = open();
    const button = screen.getByRole('button', { name: 'Tạm dừng' });
    button.focus();
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(field()).toBeNull();
  });
});
