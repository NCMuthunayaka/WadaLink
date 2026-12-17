import { isAxiosError } from 'axios';
import { mockRequestsGateway } from '@/services/mock/requests';
import { env } from '@/config/env';
import { api } from '@/store/api';
import type { MatchResult } from '@/types/provider';
import type {
  AIClassification,
  NewRequestInput,
  PopularServiceCategory,
  ServiceCategory,
  ServiceRequest,
} from '@/types/request';
import { toResult } from './helpers';
import { http } from './client';

export interface RequestsGateway {
  listCategories(): Promise<ServiceCategory[]>;
  listMyRequests(): Promise<ServiceRequest[]>;
  getRequest(id: string): Promise<ServiceRequest>;
  createRequest(input: NewRequestInput): Promise<ServiceRequest>;
  updateRequest(id: string, input: NewRequestInput): Promise<ServiceRequest>;
  getClassification(requestId: string): Promise<AIClassification>;
  getMatches(requestId: string, preference?: string, sort?: string): Promise<MatchResult>;
}

const httpRequestsGateway: RequestsGateway = {
  listCategories: async () => (await http.get<ServiceCategory[]>('/requests/categories')).data,
  listMyRequests: async () => (await http.get<ServiceRequest[]>('/requests')).data,
  getRequest: async (id) => (await http.get<ServiceRequest>(`/requests/${id}`)).data,
  createRequest: async (input) => (await http.post<ServiceRequest>('/requests', input)).data,
  updateRequest: async (id, input) => (await http.patch<ServiceRequest>(`/requests/${id}`, input)).data,
  getClassification: async (requestId) => {
    try {
      return (await http.get<AIClassification>(`/requests/${requestId}/classification`)).data;
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
      return (await http.post<AIClassification>(`/requests/${requestId}/classify`)).data;
    }
  },
  getMatches: async (requestId, preference = 'balanced', sort = 'recommended') => {
    const result = (await http.get<MatchResult>(`/requests/${requestId}/matches`, { params: { preference, sort } })).data;
    const scale = (value: number) => Math.round(value * 1000) / 10;
    return {
      ...result,
      providers: result.providers.map((provider) => ({
        ...provider,
        score: {
          total: scale(provider.score.total),
          rating: scale(provider.score.rating),
          proximity: scale(provider.score.proximity),
          response: scale(provider.score.response),
          price: scale(provider.score.price),
          experience: scale(provider.score.experience),
        },
      })),
    };
  },
};

// The mock gateway is opt-in; otherwise requests use the production API.
const gateway: RequestsGateway = env.useMock ? mockRequestsGateway : httpRequestsGateway;

export const requestsApi = api.injectEndpoints({
  endpoints: (build) => ({
    getCategories: build.query<ServiceCategory[], void>({
      queryFn: () => toResult(() => gateway.listCategories()),
    }),

    getPopularCategories: build.query<PopularServiceCategory[], number | void>({
      queryFn: (limit = 10) => toResult(async () => (await http.get<PopularServiceCategory[]>(`/requests/popular-categories?limit=${limit}`)).data),
    }),

    getMyRequests: build.query<ServiceRequest[], void>({
      queryFn: () => toResult(() => gateway.listMyRequests()),
      providesTags: (result) => [
        ...(result ?? []).map(({ id }) => ({ type: 'Request' as const, id })),
        { type: 'Request' as const, id: 'LIST' },
      ],
    }),

    getRequest: build.query<ServiceRequest, string>({
      queryFn: (id) => toResult(() => gateway.getRequest(id)),
      providesTags: (_result, _error, id) => [{ type: 'Request', id }],
    }),

    createRequest: build.mutation<ServiceRequest, NewRequestInput>({
      queryFn: (input) => toResult(() => gateway.createRequest(input)),
      invalidatesTags: [{ type: 'Request', id: 'LIST' }],
    }),

    // Invalidating the request id also refreshes its classification and matches.
    updateRequest: build.mutation<ServiceRequest, { id: string; input: NewRequestInput }>({
      queryFn: ({ id, input }) => toResult(() => gateway.updateRequest(id, input)),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Request', id },
        { type: 'Request', id: 'LIST' },
      ],
    }),

    getClassification: build.query<AIClassification, string>({
      queryFn: (requestId) => toResult(() => gateway.getClassification(requestId)),
      providesTags: (_result, _error, requestId) => [{ type: 'Request', id: requestId }],
    }),

    clarifyRequest: build.mutation<AIClassification, { requestId: string; answer: string }>({
      queryFn: ({ requestId, answer }) => toResult(async () => (await http.post<AIClassification>(`/requests/${requestId}/clarify`, { answer })).data),
      invalidatesTags: (_result, _error, { requestId }) => [{ type: 'Request', id: requestId }],
    }),
    confirmClassification: build.mutation<AIClassification, { requestId: string; categoryId: string; subcategoryId?: string }>({
      queryFn: ({ requestId, ...body }) => toResult(async () => (await http.post<AIClassification>(`/requests/${requestId}/classification/feedback`, body)).data),
      invalidatesTags: (_result, _error, { requestId }) => [{ type: 'Request', id: requestId }],
    }),
    getMatches: build.query<MatchResult, string | { requestId: string; preference: string; sort: string }>({
      queryFn: (arg) => toResult(() => typeof arg === 'string' ? gateway.getMatches(arg) : gateway.getMatches(arg.requestId, arg.preference, arg.sort)),
      providesTags: (_result, _error, arg) => [{ type: 'Request', id: typeof arg === 'string' ? arg : arg.requestId }],
    }),
  }),
});

export const {
  useGetCategoriesQuery,
  useGetPopularCategoriesQuery,
  useGetMyRequestsQuery,
  useGetRequestQuery,
  useCreateRequestMutation,
  useUpdateRequestMutation,
  useGetClassificationQuery,
  useGetMatchesQuery,
  useClarifyRequestMutation,
  useConfirmClassificationMutation,
} = requestsApi;
