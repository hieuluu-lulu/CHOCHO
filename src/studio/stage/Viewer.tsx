import { useEffect, useRef, useState } from 'react';
import type { ReviewStore } from '../review/reviewStore';
import { useReview } from '../review/useReview';
import type { StudioModel } from './model';
import { Stage } from './Stage';
import { ANGLES } from './view';

const TIMES = ['Sáng', 'Chiều', 'Tối'] as const;

interface ViewerProps {
  /** Makes what is to be seen. Another function is another thing. */
  readonly make: () => StudioModel;
  readonly reviews: ReviewStore;
  readonly id: string;
  readonly title: string;
  /** For whoever winds the model back and forth, or stops it; always the same function. */
  readonly onStage?: (stage: Stage | null) => void;
  /** Whether the next model is seen from where the last one was. */
  readonly keepView?: boolean;
}

/** One model, to be turned round, looked at from close by, and stuck pins into. */
export function Viewer({ make, reviews, id, title, onStage, keepView = false }: ViewerProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const marks = useRef<(HTMLElement | null)[]>([]);
  const own = useRef<Stage | null>(null);
  const [dusk, setDusk] = useState(0);
  const [child, setChild] = useState(false);
  const { pins } = useReview(reviews, id);

  useEffect(() => {
    if (!canvas.current) return;
    const stage = new Stage(canvas.current);
    own.current = stage;
    onStage?.(stage);
    return () => {
      own.current = null;
      onStage?.(null);
      stage.dispose();
    };
  }, [onStage]);

  const shown = useRef(false);
  useEffect(() => {
    own.current?.show(make, { keepView: keepView && shown.current });
    shown.current = true;
  }, [make, keepView]);

  useEffect(() => {
    own.current?.setDusk(dusk);
  }, [dusk]);
  useEffect(() => {
    own.current?.setChild(child);
  }, [child, make]);
  useEffect(() => {
    const stage = own.current;
    if (!stage) return;
    stage.onPick = (pin) => {
      reviews.change(id, title, { pins: [...reviews.of(id).pins, pin] });
    };
    stage.setPins(pins, (index, x, y, seen) => {
      const mark = marks.current[index];
      if (!mark) return;
      mark.style.transform = `translate(${String(x)}px, ${String(y)}px)`;
      mark.hidden = !seen;
    });
  }, [pins, reviews, id, title]);

  return (
    <div className="viewer">
      <canvas ref={canvas} aria-label={`Mô hình ${title}`} role="img" />
      <div className="viewer__pins" aria-hidden="true">
        {pins.map((pin, index) => (
          <span
            key={index}
            ref={(mark) => {
              marks.current[index] = mark;
            }}
            title={pin.text}
          >
            {index + 1}
          </span>
        ))}
      </div>
      <div className="viewer__switches" role="group" aria-label="Cách xem">
        {TIMES.map((name, time) => (
          <button
            key={name}
            type="button"
            aria-pressed={dusk === time}
            onClick={() => {
              setDusk(time);
            }}
          >
            {name}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={child}
          onClick={() => {
            setChild(!child);
          }}
        >
          So với bé
        </button>
      </div>
      <div className="viewer__angles" role="group" aria-label="Góc nhìn">
        {ANGLES.map(({ id: angle, name }) => (
          <button
            key={angle}
            type="button"
            onClick={() => {
              own.current?.lookFrom(angle);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="viewer__hint">Kéo để xoay, lăn chuột để gần xa, bấm vào hình để ghim</p>
    </div>
  );
}
