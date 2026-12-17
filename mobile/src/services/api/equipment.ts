import { env } from '@/config/env';
import { mockEquipmentGateway } from '@/services/mock/equipment';
import { api } from '@/store/api';
import type {
  Equipment,
  EquipmentStats,
  EquipmentStatus,
  NewEquipmentInput,
} from '@/types/equipment';
import { toNumber } from './mappers';
import { http } from './client';
import { toResult } from './helpers';

interface EquipmentDto {
  id: number;
  name: string;
  category: string;
  description?: string | null;
  image_url?: string | null;
  price_per_day: number | string;
  deposit: number | string;
  delivery_fee: number | string;
  delivery_radius: number;
  tags?: string[] | null;
  status: string;
  approval_status?: string | null;
  rejection_reason?: string | null;
  pickup_location?: string | null;
  return_location?: string | null;
  active_rental?: {
    id: string;
    renter_name: string;
    renter_phone?: string | null;
    due_time: string;
    hold_amount?: number | string;
    pickup_location?: string | null;
    return_location?: string | null;
    eta?: string | null;
    payment_cleared?: boolean;
  } | null;
}

interface EquipmentStatsDto {
  total_items: number;
  in_rent: number;
  mtd_revenue: number | string;
  revenue_change: number | string;
}

function requiredNumber(value: number | string, field: string): number {
  const parsed = toNumber(value);
  if (parsed === undefined) throw new Error(`Invalid ${field} returned by the equipment API.`);
  return parsed;
}

function parseEquipmentStatus(status: string): EquipmentStatus {
  switch (status) {
    case 'available':
    case 'reserved':
    case 'in_rent':
    case 'return_pending':
    case 'maintenance':
    case 'unavailable':
    case 'suspended':
    case 'inspection':
      return status;
    default:
      throw new Error(`Unexpected equipment status "${status}" returned by the API.`);
  }
}

function mapEquipment(dto: EquipmentDto): Equipment {
  const rental = dto.active_rental;
  return {
    id: String(dto.id),
    name: dto.name,
    category: dto.category,
    description: dto.description ?? undefined,
    imageUrl: dto.image_url ?? undefined,
    pricePerDay: requiredNumber(dto.price_per_day, 'price_per_day'),
    deposit: requiredNumber(dto.deposit, 'deposit'),
    deliveryFee: requiredNumber(dto.delivery_fee, 'delivery_fee'),
    deliveryRadius: dto.delivery_radius,
    tags: dto.tags ?? [],
    status: parseEquipmentStatus(dto.status),
    approvalStatus:
      dto.approval_status === 'pending' || dto.approval_status === 'approved' || dto.approval_status === 'rejected'
        ? dto.approval_status
        : undefined,
    rejectionReason: dto.rejection_reason ?? undefined,
    pickupLocation: dto.pickup_location ?? undefined,
    returnLocation: dto.return_location ?? undefined,
    activeRental: rental
      ? {
          id: rental.id,
          renterName: rental.renter_name,
          renterPhone: rental.renter_phone ?? undefined,
          dueTime: rental.due_time,
          holdAmount: rental.hold_amount === undefined
            ? undefined
            : requiredNumber(rental.hold_amount, 'active_rental.hold_amount'),
          pickupLocation: rental.pickup_location ?? undefined,
          returnLocation: rental.return_location ?? undefined,
          eta: rental.eta ?? undefined,
          paymentCleared: rental.payment_cleared,
        }
      : undefined,
  };
}

function mapEquipmentStats(dto: EquipmentStatsDto): EquipmentStats {
  return {
    totalItems: dto.total_items,
    inRent: dto.in_rent,
    mtdRevenue: requiredNumber(dto.mtd_revenue, 'mtd_revenue'),
    revenueChange: requiredNumber(dto.revenue_change, 'revenue_change'),
  };
}

function equipmentPayload(input: NewEquipmentInput) {
  return {
    name: input.name,
    category: input.category,
    description: input.description ?? null,
    image_url: input.imageUrl ?? null,
    price_per_day: input.pricePerDay,
    deposit: input.deposit ?? 0,
    delivery_fee: input.deliveryFee ?? 0,
    delivery_radius: input.deliveryRadius ?? 0,
    tags: input.tags ?? [],
    pickup_location: input.pickupLocation ?? null,
    return_location: input.returnLocation ?? null,
  };
}

// One contract, two implementations (mock and HTTP).
export interface EquipmentGateway {
  list(): Promise<Equipment[]>;
  stats(): Promise<EquipmentStats>;
  updateStatus(id: string, status: EquipmentStatus): Promise<Equipment>;
  create(input: NewEquipmentInput): Promise<Equipment>;
  remove(id: string): Promise<void>;
}

const httpEquipmentGateway: EquipmentGateway = {
  list: async () => {
    const { data } = await http.get<EquipmentDto[]>('/equipment/fleet');
    return data.map(mapEquipment);
  },
  stats: async () => mapEquipmentStats((await http.get<EquipmentStatsDto>('/equipment/stats')).data),
  updateStatus: async (id, status) =>
    mapEquipment((await http.patch<EquipmentDto>(`/equipment/${id}`, { status })).data),
  create: async (input) =>
    mapEquipment((await http.post<EquipmentDto>('/equipment/', equipmentPayload(input))).data),
  remove: async (id) => {
    await http.delete(`/equipment/${id}`);
  },
};

const gateway: EquipmentGateway = env.useMock ? mockEquipmentGateway : httpEquipmentGateway;

export const equipmentApi = api.injectEndpoints({
  endpoints: (build) => ({
    getEquipment: build.query<Equipment[], void>({
      queryFn: () => toResult(() => gateway.list()),
      providesTags: (result) => [
        ...(result ?? []).map(({ id }) => ({ type: 'Equipment' as const, id })),
        { type: 'Equipment' as const, id: 'LIST' },
      ],
    }),

    getEquipmentStats: build.query<EquipmentStats, void>({
      queryFn: () => toResult(() => gateway.stats()),
      providesTags: [{ type: 'Equipment', id: 'STATS' }],
    }),

    // Optimistic: the card updates immediately and rolls back if the call fails.
    updateEquipmentStatus: build.mutation<Equipment, { id: string; status: EquipmentStatus }>({
      queryFn: ({ id, status }) => toResult(() => gateway.updateStatus(id, status)),
      async onQueryStarted({ id, status }, { dispatch, queryFulfilled }): Promise<void> {
        const patch = dispatch(
          equipmentApi.util.updateQueryData('getEquipment', undefined, (draft) => {
            const item = draft.find((e) => e.id === id);
            if (item) {
              item.status = status;
              if (status === 'available') delete item.activeRental;
            }
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
      invalidatesTags: [{ type: 'Equipment', id: 'STATS' }],
    }),

    addEquipment: build.mutation<Equipment, NewEquipmentInput>({
      queryFn: (input) => toResult(() => gateway.create(input)),
      invalidatesTags: [
        { type: 'Equipment', id: 'LIST' },
        { type: 'Equipment', id: 'STATS' },
      ],
    }),

    removeEquipment: build.mutation<void, string>({
      queryFn: (id) => toResult(() => gateway.remove(id)),
      invalidatesTags: [
        { type: 'Equipment', id: 'LIST' },
        { type: 'Equipment', id: 'STATS' },
      ],
    }),
  }),
});

export const {
  useGetEquipmentQuery,
  useGetEquipmentStatsQuery,
  useUpdateEquipmentStatusMutation,
  useAddEquipmentMutation,
  useRemoveEquipmentMutation,
} = equipmentApi;
