import type { ChoiCard } from '../choi';
import type { Picture } from './pen';
import { SACH } from './sach';
import { VAN } from './van';
import { VAN_TWO } from './vanTwo';

/** A picture for each card of bài chòi, drawn for Xóm Quẹo: none of them follows an old print. */
export const CHOI_ART: Readonly<Record<ChoiCard, Picture>> = { ...VAN, ...VAN_TWO, ...SACH };
