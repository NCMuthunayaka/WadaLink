import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import ImageAttachmentsPicker from '@/components/common/ImageAttachmentsPicker';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Icon, { type IconName } from '@/components/ui/Icon';
import Input from '@/components/ui/Input';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import type { RootStackParamList } from '@/navigation/types';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import { mediaImageSource, uploadImage, type UploadedMedia } from '@/services/api/media';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logout, restoreSession, selectUser } from '@/store/sessionSlice';
import CategoryProposalForm from '../components/CategoryProposalForm';
import NotificationPreferences from '../components/NotificationPreferences';

interface Profile {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  businessName?: string;
  bio?: string;
  experienceYears?: number;
  hourlyRate?: number;
  serviceRadiusKm?: number;
  approvalStatus?: string;
}

interface Category {
  id: string;
  name: string;
}

interface ScopeChange {
  id: number;
  categoryIds: string[];
  categories: Category[];
  status: string;
  reviewNote?: string | null;
}

type FormState = {
  name: string;
  phone: string;
  address: string;
  business: string;
  bio: string;
  experience: string;
  rate: string;
  radius: string;
};

type ProfileView = 'menu' | 'personal' | 'business' | 'preferences' | 'scope' | 'proposal';

export default function ProfileScreen() {
  const user = useAppSelector(selectUser);
  const provider = user?.role === 'provider';
  const r = useRemote<Profile>('/users/me');
  const categories = useRemote<Category[]>('/requests/categories');
  const scopeHistory = useRemote<ScopeChange[]>(provider ? '/users/me/provider/scope-changes' : null);
  const providerGallery = useRemote<UploadedMedia[]>(provider && user ? `/media/providers/${user.id}` : null);
  const [selected, setSelected] = useState<string[]>([]);
  const [activeCategoryIds, setActiveCategoryIds] = useState<string[]>([]);
  const [draft, setDraft] = useState<FormState>();
  const [galleryImages, setGalleryImages] = useState<ImagePickerAsset[]>([]);
  const [view, setView] = useState<ProfileView>('menu');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [appRating, setAppRating] = useState(5);
  const [appComment, setAppComment] = useState('');
  const [appFeedbackMessage, setAppFeedbackMessage] = useState('');
  const [appFeedbackBusy, setAppFeedbackBusy] = useState(false);

  const dispatch = useAppDispatch();
  const nav = useNavigation<NavigationProp<RootStackParamList>>();
  const tabNav = nav as unknown as NavigationProp<Record<string, object | undefined>>;

  const p = r.data;

  async function submitAppFeedback() {
    setAppFeedbackBusy(true);
    setAppFeedbackMessage('');
    try {
      await http.post('/feedback/app', { rating: appRating, comment: appComment });
      setAppComment('');
      setAppFeedbackMessage('Thanks for rating WadaLink. Your feedback was sent to our team.');
    } catch (error) {
      setAppFeedbackMessage(toApiError(error).message);
    } finally {
      setAppFeedbackBusy(false);
    }
  }
  const form = draft ?? {
    name: p?.name ?? user?.name ?? '',
    phone: p?.phone ?? user?.phone ?? '',
    address: p?.address ?? '',
    business: p?.businessName ?? '',
    bio: p?.bio ?? '',
    experience: String(p?.experienceYears ?? 0),
    rate: String(p?.hourlyRate ?? 0),
    radius: String(p?.serviceRadiusKm ?? 10),
  };

  useEffect(() => {
    if (!provider) return;
    void http
      .get<Category[]>('/users/me/provider/categories')
      .then((x) => {
        const ids = x.data.map((c) => String(c.id));
        setSelected(ids);
        setActiveCategoryIds(ids);
      })
      .catch((e) => setMessage(toApiError(e).message));
  }, [provider]);

  const pendingScopeChange = scopeHistory.data?.find((change) => change.status === 'pending');
  const scopeUnchanged =
    selected.length === activeCategoryIds.length && selected.every((id) => activeCategoryIds.includes(id));

  const approvedNames = (categories.data ?? [])
    .filter((c) => activeCategoryIds.includes(String(c.id)))
    .map((c) => c.name);

  async function save() {
    setBusy(true);
    setMessage('');
    try {
      await http.patch(provider ? '/users/me/provider' : '/users/me', {
        full_name: form.name,
        phone: form.phone,
        ...(provider
          ? {
              business_name: form.business,
              bio: form.bio,
              experience_years: Number(form.experience),
              hourly_rate: Number(form.rate),
              service_radius_km: Number(form.radius),
            }
          : { address: form.address }),
      });
      setMessage('Profile saved successfully.');
      setDraft(undefined);
      await r.reload();
      void dispatch(restoreSession());
    } catch (e) {
      setMessage(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function requestScopeChange() {
    setBusy(true);
    setMessage('');
    try {
      await http.post('/users/me/provider/scope-changes', { categoryIds: selected.map(Number) });
      await scopeHistory.reload();
      setMessage('Service scope request sent for review. Your current approved services stay active until reviewed.');
    } catch (e) {
      setMessage(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveGallery() {
    if (!user || !galleryImages.length) return;
    setBusy(true);
    setMessage('');
    try {
      for (const asset of galleryImages) {
        await uploadImage('provider', user.id, asset);
        setGalleryImages((current) => current.filter((item) => item.uri !== asset.uri));
      }
      setMessage('Photos added to your service profile.');
      await providerGallery.reload();
    } catch (e) {
      setMessage(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  const update = (key: keyof FormState, value: string) => setDraft({ ...form, [key]: value });

  const openSubView = (next: ProfileView) => {
    setMessage('');
    setView(next);
  };

  const pageTitle =
    view === 'personal'
      ? 'Personal details'
      : view === 'business'
        ? 'Service profile & photos'
        : view === 'preferences'
          ? 'Notification preferences'
          : view === 'scope'
            ? 'Service scope'
            : view === 'proposal'
              ? 'Propose a category'
              : provider
                ? 'Provider profile'
                : 'Your account';

  return (
    <FeaturePage title={pageTitle} showBack={false} refresh={() => void r.reload()} refreshing={r.loading}>
      {!!r.error && <Notice text={r.error} retry={() => void r.reload()} />}

      {view !== 'menu' ? (
        <Button
          label={provider ? 'Back to provider profile' : 'Back to account'}
          variant="ghost"
          icon="arrow-back"
          onPress={() => openSubView('menu')}
        />
      ) : (
        <Text color={colors.textSecondary}>Manage your details and notification preferences.</Text>
      )}

      {view === 'menu' && (
        <View style={styles.stack}>
          <Card style={styles.identityCard}>
            <View style={styles.identityRow}>
              <Avatar name={p?.name ?? user?.name ?? ''} size={56} verified={provider && p?.approvalStatus === 'approved'} />
              <View style={styles.identityText}>
                <Text variant="headlineSm">{p?.name ?? user?.name}</Text>
                <Text variant="bodyMd" color={colors.textMuted}>
                  {p?.email ?? user?.email}
                </Text>
                <View style={styles.rolePill}>
                  <Text variant="labelSm" color={provider ? '#00604F' : '#16478E'}>
                    {provider
                      ? `Provider · ${p?.approvalStatus ? p.approvalStatus.charAt(0).toUpperCase() + p.approvalStatus.slice(1) : 'Active'}`
                      : 'Customer'}
                  </Text>
                </View>
              </View>
            </View>
          </Card>

          <MenuListRow
            icon="edit"
            title="Personal details"
            subtitle={provider ? 'Name, phone and contact info' : 'Name, phone and address'}
            onPress={() => openSubView('personal')}
          />

          <MenuListRow
            icon="notification"
            title="Notification preferences"
            subtitle="Email and device push"
            onPress={() => openSubView('preferences')}
          />

          <Card style={styles.appFeedbackCard}>
            <Text variant="headlineSm">Rate the WadaLink app</Text>
            <Text color={colors.textSecondary}>Tell us how the app and service are working for you.</Text>
            <View style={styles.appStars} accessibilityRole="radiogroup" aria-label="App rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable key={star} accessibilityRole="radio" accessibilityLabel={`${star} of 5 stars`} accessibilityState={{ checked: star === appRating }} onPress={() => setAppRating(star)}>
                  <Text variant="headlineMd" color={star <= appRating ? '#8B5900' : colors.borderStrong}>{star <= appRating ? '★' : '☆'}</Text>
                </Pressable>
              ))}
            </View>
            <Input label="Feedback (optional)" placeholder="What should we improve?" multiline maxLength={2000} value={appComment} onChangeText={setAppComment} />
            <Button label="Send app feedback" loading={appFeedbackBusy} onPress={() => void submitAppFeedback()} />
            {appFeedbackMessage ? <Notice text={appFeedbackMessage} /> : null}
          </Card>

          {provider ? (
            <>
              <MenuListRow
                icon="verified"
                title="Approved service scope"
                subtitle="Review and request changes to your services"
                onPress={() => openSubView('scope')}
              />
              <MenuListRow
                icon="add"
                title="Propose a service category"
                subtitle="Request a category not in the catalog"
                onPress={() => openSubView('proposal')}
              />
              <MenuListRow
                icon="handyman"
                title="Service profile & photos"
                subtitle="Business bio, hourly rate (LKR), radius & work photos"
                onPress={() => openSubView('business')}
              />
            </>
          ) : (
            <MenuListRow
              icon="equipment-reservations"
              title="Browse equipment"
              subtitle="Find tools near you"
              onPress={() => tabNav.navigate('Rentals')}
            />
          )}

          <MenuListRow
            icon="calendar"
            title="Rental history"
            subtitle="Upcoming, active and past reservations"
            onPress={() => nav.navigate('Reservations')}
          />

          <Button
            size="lg"
            variant="outline"
            label="Sign out"
            icon="logout"
            onPress={() => void dispatch(logout())}
          />
        </View>
      )}

      {view === 'personal' && (
        <Card style={s.card}>
          <Input label="Full name" value={form.name} onChangeText={(v) => update('name', v)} />
          <Input label="Phone number" value={form.phone} onChangeText={(v) => update('phone', v)} keyboardType="phone-pad" />
          {!provider ? (
            <Input label="Address" value={form.address} onChangeText={(v) => update('address', v)} />
          ) : null}
          <View style={styles.emailRow}>
            <Text color={colors.textMuted}>Email</Text>
            <Text variant="labelMd">{p?.email ?? user?.email}</Text>
          </View>
          <Button
            size="lg"
            label="Save details"
            loading={busy}
            disabled={form.name.trim().length < 2}
            onPress={() => void save()}
          />
        </Card>
      )}

      {view === 'business' && provider && (
        <>
          <Card style={s.card}>
            <Text variant="headlineSm">Service details</Text>
            <Input label="Business name" value={form.business} onChangeText={(v) => update('business', v)} />
            <Input label="Biography" value={form.bio} onChangeText={(v) => update('bio', v)} multiline />
            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Input label="Years experience" value={form.experience} onChangeText={(v) => update('experience', v)} keyboardType="number-pad" />
              </View>
              <View style={styles.col}>
                <Input label="Hourly rate (LKR)" value={form.rate} onChangeText={(v) => update('rate', v)} keyboardType="decimal-pad" />
              </View>
            </View>
            <Input label="Service radius (km)" value={form.radius} onChangeText={(v) => update('radius', v)} keyboardType="decimal-pad" />
            <Button size="lg" label="Save service profile" loading={busy} onPress={() => void save()} />
          </Card>

          <Card style={s.card}>
            <Text variant="headlineSm">Service photos</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              Show customers examples of your work. Photos appear on your public provider profile.
            </Text>
            {providerGallery.error ? (
              <Notice text={providerGallery.error} retry={() => void providerGallery.reload()} />
            ) : null}
            {providerGallery.data?.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.galleryRow}>
                {providerGallery.data.map((photo) => (
                  <Image
                    key={photo.id}
                    source={mediaImageSource(photo.url)}
                    style={styles.galleryThumb}
                    accessibilityLabel="Provider service photo"
                  />
                ))}
              </ScrollView>
            ) : null}
            <ImageAttachmentsPicker assets={galleryImages} onChange={setGalleryImages} disabled={busy} />
            <Button
              size="lg"
              label="Upload service photos"
              loading={busy}
              disabled={!galleryImages.length}
              onPress={() => void saveGallery()}
            />
          </Card>
        </>
      )}

      {view === 'preferences' && <NotificationPreferences />}

      {view === 'scope' && provider && (
        <View style={styles.stack}>
          <Card style={s.card}>
            <Text variant="headlineSm">Approved services</Text>
            <Text color={colors.textSecondary}>
              {approvedNames.length ? approvedNames.join(', ') : 'No approved categories yet.'}
            </Text>
            {pendingScopeChange ? (
              <Notice
                text={`Pending review: ${pendingScopeChange.categories.map((category) => category.name).join(', ')}`}
              />
            ) : null}
          </Card>

          <Card style={s.card}>
            <Text variant="headlineSm">Request a scope change</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              Approved categories stay active until your requested changes are reviewed.
            </Text>
            {!!categories.error && <Notice text={categories.error} retry={() => void categories.reload()} />}
            <View style={s.row}>
              {categories.data?.map((category) => {
                const active = selected.includes(String(category.id));
                return (
                  <Chip
                    key={category.id}
                    label={category.name}
                    selected={active}
                    onPress={
                      busy || !!pendingScopeChange
                        ? undefined
                        : () =>
                            setSelected(
                              active
                                ? selected.filter((id) => id !== String(category.id))
                                : [...selected, String(category.id)],
                            )
                    }
                  />
                );
              })}
            </View>
            <Button
              size="lg"
              label={pendingScopeChange ? 'Pending review' : 'Send for review'}
              loading={busy}
              disabled={busy || !!pendingScopeChange || scopeUnchanged || !selected.length}
              onPress={() => void requestScopeChange()}
            />
          </Card>
        </View>
      )}

      {view === 'proposal' && provider && <CategoryProposalForm />}

      {!!message && <Notice text={message} />}
    </FeaturePage>
  );
}

function MenuListRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.listButton, pressed && styles.listButtonPressed]}
    >
      <View style={styles.listIcon}>
        <Icon name={icon} size={20} color={colors.primary} />
      </View>
      <View style={styles.listCopy}>
        <Text variant="labelLg">{title}</Text>
        <Text variant="bodySm" color={colors.textMuted} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  appFeedbackCard: { gap: spacing.sm },
  appStars: { flexDirection: 'row', gap: spacing.md },
  stack: { gap: spacing.sm },
  identityCard: { gap: spacing.sm },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  identityText: { flex: 1, gap: 2 },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: '#E8F0FF',
  },
  listButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 65,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  listButtonPressed: { borderColor: '#9DBDEF', backgroundColor: '#FAFDFF' },
  listIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listCopy: { flex: 1, gap: 2 },
  emailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  twoCol: { flexDirection: 'row', gap: spacing.sm },
  col: { flex: 1 },
  galleryRow: { gap: spacing.sm },
  galleryThumb: { width: 112, height: 112, borderRadius: 12 },
});
