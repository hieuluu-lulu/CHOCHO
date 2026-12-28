import { useEffect, useRef, type MouseEvent } from 'react';
import type { Size } from '../flows/usePanZoom';
import type { Country } from './Country';
import type { Point } from './marker';
import { EXTENT, farthest, seenIn, type MapView } from './view';

/** Pixels to a meter. */
const SCALE = 0.27;
const WIDTH = Math.round(EXTENT.width * SCALE);
const HEIGHT = Math.round(EXTENT.height * SCALE);
const SHARP = 2;

interface MinimapProps {
  readonly country: Country;
  /** How much of the picture of the country there is. */
  readonly share: number;
  readonly view: MapView;
  readonly size: Size;
  readonly onGo: (spot: Point) => void;
}

/** The whole country in a corner, with a frame round what is seen of it. A click goes there. */
export function Minimap(props: MinimapProps) {
  // It has nothing to tell while all of the country is seen anyway.
  return props.view.scale < farthest(props.size) * 1.4 ? null : <Corner {...props} />;
}

function Corner({ country, share, view, size, onGo }: MinimapProps) {
  const paper = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    paper.current
      ?.getContext('2d')
      ?.drawImage(country.overview, 0, 0, WIDTH * SHARP, HEIGHT * SHARP);
  }, [country, share]);
  const { x, z, width, height } = seenIn(view, size);
  return (
    <button
      type="button"
      className="minimap"
      aria-label="Bản đồ nhỏ: bấm để tới đó"
      style={{ width: WIDTH, height: HEIGHT }}
      onClick={(event: MouseEvent<HTMLElement>) => {
        const { left, top } = event.currentTarget.getBoundingClientRect();
        onGo({
          x: EXTENT.minX + (event.clientX - left) / SCALE,
          z: EXTENT.minZ + (event.clientY - top) / SCALE,
        });
      }}
    >
      <canvas ref={paper} width={WIDTH * SHARP} height={HEIGHT * SHARP} />
      <i
        style={{
          left: (x - EXTENT.minX) * SCALE,
          top: (z - EXTENT.minZ) * SCALE,
          width: width * SCALE,
          height: height * SCALE,
        }}
      />
    </button>
  );
}
