// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCompassStore, createValueStore } from '../../src/app/gameStore';
import { NO_COMPASS } from '../../src/game/CompassView';
import type { FriendPlight } from '../../src/game/GameplayHud';
import { NO_COMPANY, type CompanyView } from '../../src/net/CompanyView';
import { CompanyPanel } from '../../src/ui/components/CompanyPanel';
import { Compass } from '../../src/ui/components/Compass';
import { invitedTo, isLocalPage, linkToRoom } from '../../src/ui/inviteLink';
import { PlayerNameContext } from '../../src/ui/hooks/playerName';
import { TogetherScreen } from '../../src/ui/screens/TogetherScreen';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const TI = { seat: 0, name: 'Tí', away: true, me: true };
const NA = { seat: 1, name: 'Na', away: false, me: false };
const ROOM: Partial<CompanyView> = { phase: 'together', code: 'K7MWQ', members: [TI, NA] };

function createCompany(first: Partial<CompanyView> = {}) {
  const company = createValueStore<CompanyView>({ ...NO_COMPANY, ...first });
  const tell = (view: Partial<CompanyView>): void => {
    act(() => {
      company.set({ ...NO_COMPANY, ...view });
    });
  };
  return { company, tell };
}

describe('the way into a room', () => {
  function open(
    view: Partial<CompanyView> = {},
    { playerName = '', invite = null }: { playerName?: string; invite?: string | null } = {},
  ) {
    const actions = {
      onCreateRoom: vi.fn(),
      onJoinRoom: vi.fn(),
      onLeaveRoom: vi.fn(),
      onPlay: vi.fn(),
      onClose: vi.fn(),
    };
    const { company, tell } = createCompany(view);
    render(
      <PlayerNameContext value={{ name: playerName, onRename: vi.fn() }}>
        <TogetherScreen company={company} invite={invite} {...actions} />
      </PlayerNameContext>,
    );
    return { tell, ...actions };
  }
  const nameField = (): HTMLInputElement => screen.getByLabelText('Tên của bạn');
  const codeField = (): HTMLInputElement => screen.getByLabelText('Mã phòng');
  const press = (name: string): void => {
    fireEvent.click(screen.getByRole('button', { name }));
  };

  it('opens a room under the name that was typed, or one for whoever types none', () => {
    const { onCreateRoom } = open();
    expect(document.activeElement).toBe(nameField());
    press('Tạo phòng mới');
    expect(onCreateRoom).toHaveBeenLastCalledWith('Bạn nhỏ');
    fireEvent.change(nameField(), { target: { value: '  Bé  Út ' } });
    press('Tạo phòng mới');
    expect(onCreateRoom).toHaveBeenLastCalledWith('Bé Út');
  });

  it('goes into a room by its code, however it is typed, and says when it cannot be one', () => {
    const { onJoinRoom, onCreateRoom } = open({}, { playerName: 'Na' });
    const join = screen.getByRole('button', { name: 'Vào phòng' });
    expect(join).toHaveProperty('disabled', true);
    fireEvent.change(codeField(), { target: { value: 'k7' } });
    fireEvent.click(join);
    expect(onJoinRoom).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe('Mã phòng gồm 5 chữ cái và số.');
    expect(codeField().getAttribute('aria-invalid')).toBe('true');
    fireEvent.change(codeField(), { target: { value: 'k7 mwq' } });
    expect(screen.getByRole('alert').textContent).toBe('');
    const form = codeField().form;
    if (!form) throw new Error('No form');
    fireEvent.submit(form);
    expect(onJoinRoom).toHaveBeenCalledWith('K7MWQ', 'Na');
    // Enter with no code is the other way in.
    fireEvent.change(codeField(), { target: { value: '' } });
    fireEvent.submit(form);
    expect(onCreateRoom).toHaveBeenCalledWith('Na');
  });

  it('has the code of an invitation filled in, one press away', () => {
    const { onJoinRoom } = open({}, { playerName: 'Na', invite: 'K7MWQ' });
    expect(codeField().value).toBe('K7MWQ');
    const join = screen.getByRole('button', { name: 'Vào phòng' });
    expect(document.activeElement).toBe(join);
    fireEvent.click(join);
    expect(onJoinRoom).toHaveBeenCalledWith('K7MWQ', 'Na');
  });

  it('waits for the answer, and says what went wrong', () => {
    const { tell, onLeaveRoom, onClose } = open({ phase: 'knocking' }, { playerName: 'Na' });
    expect(screen.getByRole('status').textContent).toBe('Đang vào phòng…');
    expect(screen.getByRole('button', { name: 'Tạo phòng mới' })).toHaveProperty('disabled', true);
    press('Quay lại');
    // On the way in is no longer wanted either, however one goes back.
    expect([onLeaveRoom.mock.calls.length, onClose.mock.calls.length]).toEqual([1, 1]);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect([onLeaveRoom.mock.calls.length, onClose.mock.calls.length]).toEqual([2, 2]);
    tell({ problem: 'no-room' });
    expect(screen.getByRole('alert').textContent).toMatch(/Không có phòng nào/);
    tell({ problem: 'unreachable' });
    expect(screen.getByRole('alert').textContent).toMatch(/Không tìm được ai/);
    press('Quay lại');
    expect(onLeaveRoom).toHaveBeenCalledTimes(2);
  });

  it('explains a long wait: a way between two windows takes some finding', () => {
    vi.useFakeTimers();
    try {
      open({ phase: 'knocking' }, { playerName: 'Na' });
      act(() => {
        vi.advanceTimersByTime(6000);
      });
      expect(screen.getByRole('status').textContent).toBe('Đang vào phòng…');
      act(() => {
        vi.advanceTimersByTime(2000);
      });
      expect(screen.getByRole('status').textContent).toMatch(/tìm đường nối hai máy/);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows the code of the room, who is there, and the way in and out', () => {
    const { tell, onPlay, onLeaveRoom } = open({ ...ROOM, members: [TI] });
    expect(document.querySelector('.invite__code')?.textContent).toBe('Mã phòng: K7MWQ');
    const names = (): (string | null)[] =>
      within(screen.getByRole('list', { name: 'Ai đang trong phòng' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent);
    expect(names()).toEqual(['Tí (bạn)']);
    tell(ROOM);
    expect(names()).toEqual(['Tí (bạn)', 'Na']);
    press('Vào chơi');
    expect(onPlay).toHaveBeenCalledOnce();
    press('Rời phòng');
    expect(onLeaveRoom).toHaveBeenCalledOnce();
  });

  it('copies the link, or shows it where the browser has no clipboard', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    open(ROOM);
    press('Sao chép đường dẫn');
    await screen.findByText('Đã sao chép!');
    expect(writeText).toHaveBeenCalledWith(linkToRoom('K7MWQ', window.location));
    writeText.mockRejectedValue(new Error('No'));
    press('Đã sao chép!');
    const field = await screen.findByLabelText<HTMLInputElement>('Đường dẫn mời bạn bè');
    expect(field.value).toMatch(/\?room=K7MWQ$/);
    // The tests run on a page of this computer.
    expect(screen.getByText(/chỉ mở được trên máy của bạn/)).toBeTruthy();
  });
});

describe('the link of an invitation', () => {
  const page = (href: string): URL => new URL(href);

  it('leads into the room, and carries nothing else of the page', () => {
    const link = linkToRoom('K7MWQ', page('https://xom.example/game/?debug&room=AAAAA#top'));
    expect(link).toBe('https://xom.example/game/?room=K7MWQ');
    expect(invitedTo(page(link))).toBe('K7MWQ');
    expect(invitedTo(page('https://xom.example/?room=k7mwq'))).toBe('K7MWQ');
    expect(invitedTo(page('https://xom.example/?room=nonsense'))).toBeNull();
    expect(invitedTo(page('https://xom.example/'))).toBeNull();
  });

  it('is known to be useless elsewhere when the page is this computer’s own', () => {
    expect(isLocalPage(page('http://localhost:5173/'))).toBe(true);
    expect(isLocalPage(page('http://127.0.0.1:4173/'))).toBe(true);
    expect(isLocalPage(page('http://192.168.1.20:5173/'))).toBe(false);
  });
});

describe('friends while playing', () => {
  function play(view: Partial<CompanyView> = {}, plight: FriendPlight | null = null) {
    const { company, tell } = createCompany(view);
    const compass = createCompassStore();
    const { container } = render(
      <>
        <Compass source={compass} />
        <CompanyPanel source={company} compass={compass} plight={plight} />
      </>,
    );
    const panel = (): Element | null => container.querySelector('.company');
    return { tell, compass, container, panel };
  }

  it('is nothing at all for whoever plays alone', () => {
    const { panel, container } = play();
    expect(panel()).toBeNull();
    expect(container.querySelectorAll('.compass__friend')).toHaveLength(0);
  });

  it('waits for the first friend, then says who came, how far they are, and who left', () => {
    const { tell, compass, panel, container } = play({
      ...ROOM,
      members: [{ ...TI, away: false }],
    });
    expect(panel()?.textContent).toBe('Phòng K7MWQĐang đợi bạn vào…');
    tell({ ...ROOM, news: { id: 1, kind: 'came', name: 'Na' } });
    expect(screen.getByRole('status').textContent).toBe('Na vừa vào xóm!');
    act(() => {
      compass.setCompass({
        ...NO_COMPASS,
        friends: [{ seat: 1, bearing: Math.PI / 2, distance: 42 }],
      });
    });
    expect(screen.getByRole('listitem').textContent).toBe('Na42 m');
    // On the dial they are to the left, in the colour of their shirt.
    const dot = container.querySelector('.compass__friend');
    expect(dot?.getAttribute('transform')).toBe('rotate(-90 24 24)');
    expect(dot?.getAttribute('fill')).toBe('#D0402F');
    tell({ ...ROOM, members: [TI, { ...NA, away: true }] });
    expect(screen.getByRole('listitem').textContent).toBe('Natạm nghỉ');
    tell({ ...ROOM, members: [TI], news: { id: 2, kind: 'left', name: 'Na' } });
    expect(screen.getByRole('status').textContent).toBe('Na về nhà rồi.');
  });

  it('says what a dog is up to with a friend, before any other news', () => {
    const news = { id: 1, kind: 'came', name: 'Na' } as const;
    play({ ...ROOM, news }, { kind: 'chased', dog: 'Mực', friend: 'Na' });
    expect(screen.getByRole('status').textContent).toBe('Mực đang dí Na!');
    cleanup();
    play({ ...ROOM, news }, { kind: 'bitten', dog: 'Mực', friend: 'Na' });
    expect(screen.getByRole('status').textContent).toBe('Mực ngoạm quần Na rồi!');
  });

  it('says when the connection breaks, and when it is gone for good', () => {
    const { tell, panel } = play({ ...ROOM, phase: 'astray' });
    expect(screen.getByRole('status').textContent).toBe('Mất kết nối, đang nối lại…');
    tell({ problem: 'lost' });
    expect(panel()?.textContent).toMatch(/chơi tiếp một mình/);
  });
});
