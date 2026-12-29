import { useSyncExternalStore } from 'react';
import { NO_REVIEW, type Review, type ReviewStore, type Reviews } from './reviewStore';

export function useReviews(store: ReviewStore): Reviews {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}

export function useReview(store: ReviewStore, id: string): Review {
  return useReviews(store)[id] ?? NO_REVIEW;
}
