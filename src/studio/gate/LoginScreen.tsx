import { useState } from 'react';
import { canCheck, isKey } from './gate';

interface LoginScreenProps {
  readonly onEnter: () => void;
}

/** Who is there? The page behind it is only built once somebody is let in. */
export function LoginScreen({ onEnter }: LoginScreenProps) {
  const [checking, setChecking] = useState(false);
  const [wrong, setWrong] = useState(false);
  const able = canCheck();

  const enter = async (form: FormData): Promise<void> => {
    const [name, password] = [form.get('name'), form.get('password')];
    if (typeof name !== 'string' || typeof password !== 'string') return;
    setChecking(true);
    setWrong(false);
    const right = await isKey(name, password).catch(() => false);
    setChecking(false);
    if (right) onEnter();
    else setWrong(true);
  };

  return (
    <main className="login">
      <form
        className="login__card"
        onSubmit={(event) => {
          event.preventDefault();
          void enter(new FormData(event.currentTarget));
        }}
      >
        <h1>Xưởng duyệt</h1>
        <p>Chỗ này dành cho người làm game.</p>
        <label>
          Tên đăng nhập
          <input name="name" autoComplete="username" autoCapitalize="none" required autoFocus />
        </label>
        <label>
          Mật khẩu
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {wrong && (
          <p className="login__wrong" role="alert">
            Sai tên hoặc mật khẩu.
          </p>
        )}
        {!able && (
          <p className="login__wrong" role="alert">
            Trình duyệt chỉ kiểm tra được mật khẩu trên trang https hoặc localhost.
          </p>
        )}
        <button type="submit" disabled={checking || !able}>
          {checking ? 'Đang kiểm tra…' : 'Vào xưởng'}
        </button>
      </form>
    </main>
  );
}
