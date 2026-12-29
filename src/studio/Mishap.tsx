import { Component, type ReactNode } from 'react';

interface MishapProps {
  readonly children?: ReactNode;
}

interface MishapState {
  readonly error: string | null;
}

/** Whoever works here is told what broke: they are the ones who have it mended. */
export class Mishap extends Component<MishapProps, MishapState> {
  override state: MishapState = { error: null };

  static getDerivedStateFromError(error: unknown): MishapState {
    return { error: error instanceof Error ? `${error.name}: ${error.message}` : String(error) };
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;
    return (
      <div className="wait" role="alert">
        <p>Mục này bị lỗi. Góp ý vẫn còn, tải lại trang là xem tiếp được.</p>
        <code>{error}</code>
      </div>
    );
  }
}
