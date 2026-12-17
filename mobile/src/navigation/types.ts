import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthRole } from '@/types/auth';

export type AuthStackParamList = {
  Landing: undefined;
  RoleSelection: undefined;
  Login: { role?: AuthRole; email?: string } | undefined;
  Register: { role?: AuthRole } | undefined;
  ForgotPassword: { role?: AuthRole; email?: string } | undefined;
};

export type CustomerTabParamList = {
  Home: undefined;
  Rentals: undefined;
  Jobs: undefined;
  Messages: undefined;
  Profile: undefined;
};

// The customer area is a stack so the request flow can cover the tab bar.
export type CustomerStackParamList = {
  CustomerTabs: NavigatorScreenParams<CustomerTabParamList> | undefined;
  CreateRequest: { requestId?: string; categoryId?: string; mode?: 'exact' | 'ai' } | undefined;
  AIResult: { requestId: string };
  MatchingProviders: { requestId: string };
  QuotationComparison: { requestId: string };
  BookingConfirmation: { requestId: string; quotationId: string };
};

export type RootStackParamList = {
  BookingConfirmation: { requestId: string; quotationId: string };
  MatchingProviders: { requestId: string };
  PublicProviderProfile: { providerId: string; requestId?: string };
  QuotationComparison: { requestId: string };
  JobDetail: { requestId: string };
  ActiveJob: { requestId: string };
  QuotationSubmission: { requestId: string };
  Chat: { requestId: string };
  Reviews: { requestId?: string; reservationId?: string };
  Notifications: undefined;
  EquipmentCatalog: { query?: string; requestId?: string } | undefined;
  EquipmentDetail: { equipmentId: string; requestId?: string };
  EquipmentForm: { equipmentId?: string } | undefined;
  Reservations: undefined;

  // Signed out
  Auth: undefined;
  // Signed in (which one appears depends on getAccessState)
  CustomerApp: undefined;
  ProviderTabs: undefined;
  AccountGate: undefined;
  // Development only
  UIKit: undefined;
};

export type CustomerStackScreenProps<T extends keyof CustomerStackParamList> = NativeStackScreenProps<
  CustomerStackParamList,
  T
>;

export type CustomerTabScreenProps<T extends keyof CustomerTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, T>,
  NativeStackScreenProps<CustomerStackParamList>
>;
