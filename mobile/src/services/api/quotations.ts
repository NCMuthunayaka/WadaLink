import { api } from '@/store/api';
import { http } from './client';
import { toResult } from './helpers';
import type { Quotation } from '@/types/quotation';

const quotationApi = api.injectEndpoints({
  endpoints: (build) => ({
    getQuotations: build.query<Quotation[], string>({
      queryFn: (requestId) => toResult(async () => (await http.get<Quotation[]>(`/quotations/request/${requestId}`)).data),
      providesTags: ['Quotation'],
    }),
    selectQuotation: build.mutation<Quotation, { requestId: string; quotationId: string }>({
      queryFn: ({ requestId, quotationId }) => toResult(async () => (await http.post<Quotation>(`/quotations/request/${requestId}/select/${quotationId}`)).data),
      invalidatesTags: ['Quotation', 'Request'],
    }),
  }),
});

export const { useGetQuotationsQuery, useSelectQuotationMutation } = quotationApi;
