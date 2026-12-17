import type { ID } from './common';

// provider_scores has one column per component (rating_score, price_score,
// experience_score, distance_score, response_time_score) plus total_score.
export type MatchComponent = 'rating' | 'proximity' | 'response' | 'price' | 'experience';

/** Every value is 0 to 100. */
export interface MatchScoreBreakdown {
  total: number;
  rating: number;
  proximity: number;
  response: number;
  price: number;
  experience: number;
}

/** One ranked provider for a request (provider_scores joined with provider data). */
export interface MatchedProvider {
  reasons?: string[];
  missingFactors?: string[];
  availabilityStatus?: string;
  providerId: ID;
  name: string;
  photoUrl?: string;
  businessName?: string;
  experienceYears: number;
  /** Average of the provider's reviews. */
  rating: number;
  averageRating?: number | null;
  reviewCount: number;
  verified: boolean;
  distanceKm?: number | null;
  responseMinutes?: number | null;
  hourlyRate?: number | null;
  estimatedPrice?: number | null;
  /** rank_position, 1 = best */
  rank: number;
  weightedRank?: number;
  score: MatchScoreBreakdown;
}

export interface MatchResult {
  requestId: ID;
  preference?: string;
  rankingVersion?: string;
  matchingStatus?: string;
  /** Weights the ranking used, summing to 1. Shown in the "transparent AI" banner. */
  weights: Record<MatchComponent, number>;
  priceOnlyProviderIds?: ID[];
  providers: MatchedProvider[];
}
