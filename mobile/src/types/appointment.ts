import type { ID, ISODate } from './common';

export type AppointmentStatus = 'booked' | 'in_progress' | 'completed' | 'cancelled';

export interface ServiceAppointment {
  id: ID;
  requestId: ID;
  quotationId: ID;
  customerId: ID;
  providerId: ID;
  scheduledAt: ISODate | null;
  preferredDate: string | null;
  preferredTimeSlot: string | null;
  status: AppointmentStatus;
  cancellationReason: string | null;
  createdAt: ISODate;
  updatedAt: ISODate;
}
