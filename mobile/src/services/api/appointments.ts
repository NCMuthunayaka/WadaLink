import { api } from '@/store/api';
import { toApiError } from './helpers';
import { http } from './client';
import type { ServiceAppointment } from '@/types/appointment';

const appointmentApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAppointmentForRequest: build.query<ServiceAppointment, string>({
      queryFn: async (requestId) => {
        try {
          const response = await http.get<ServiceAppointment>(
            `/appointments/request/${requestId}`,
          );
          return { data: response.data };
        } catch (error) {
          return { error: toApiError(error) };
        }
      },
      providesTags: ['Booking'],
    }),
  }),
});

export const { useGetAppointmentForRequestQuery } = appointmentApi;
