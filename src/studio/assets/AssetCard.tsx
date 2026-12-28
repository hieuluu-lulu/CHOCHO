import { useEffect, useRef } from 'react';
import type { Verdict } from '../review/reviewStore';
import { VerdictDot } from '../review/ReviewPanel';
import type { Thumbnails } from '../stage/Thumbnails';
import type { StudioAsset } from './asset';

interface AssetCardProps {
  readonly asset: StudioAsset;
  readonly verdict: Verdict;
  readonly thumbnails: Thumbnails;
  readonly onOpen: () => void;
}

/** A small picture with a name; the picture is drawn once somebody has scrolled to it. */
export function AssetCard({ asset, verdict, thumbnails, onOpen }: AssetCardProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const picture = canvas.current;
    if (!picture) return;
    let cancel: (() => void) | null = null;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting !== true) {
          cancel?.();
          cancel = null;
        } else if (picture.dataset.drawn !== 'true') cancel ??= thumbnails.ask(picture, asset.make);
      },
      { rootMargin: '200px' },
    );
    seen.observe(picture);
    return () => {
      seen.disconnect();
      cancel?.();
    };
  }, [asset, thumbnails]);

  return (
    <button type="button" className="card" data-verdict={verdict} onClick={onOpen}>
      <canvas ref={canvas} width={464} height={352} />
      <span className="card__name">
        <VerdictDot verdict={verdict} />
        {asset.name}
      </span>
      {asset.fresh === true && <em>Mới</em>}
    </button>
  );
}
