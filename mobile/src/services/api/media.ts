import * as ImagePicker from 'expo-image-picker';
import { http } from './client';
import { authToken } from './session';

export type MediaEntity = 'service_request' | 'equipment' | 'provider';

export interface UploadedMedia {
  id: string;
  contentType: string;
  sizeBytes: number;
  url: string;
  createdAt: string;
}

interface NativeImagePart {
  uri: string;
  name: string;
  type: string;
}

type NativeMultipartFormData = FormData & {
  append(name: string, value: NativeImagePart): void;
};

export async function pickImageAssets(
  currentCount: number,
  maxItems = 5,
): Promise<ImagePicker.ImagePickerAsset[]> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Allow photo library access to attach images.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: Math.max(1, maxItems - currentCount),
    quality: 0.8,
  });
  return result.canceled ? [] : result.assets;
}

export async function uploadImage(
  entityType: MediaEntity,
  entityId: number | string,
  asset: ImagePicker.ImagePickerAsset,
): Promise<UploadedMedia> {
  const body = new FormData() as NativeMultipartFormData;
  body.append('entity_type', entityType);
  body.append('entity_id', String(entityId));
  body.append('file', {
    uri: asset.uri,
    name: asset.fileName || `upload-${Date.now()}.jpg`,
    type: asset.mimeType || 'image/jpeg',
  });
  const response = await http.post<UploadedMedia>('/media/upload', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export function resolveMediaUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const origin = (http.defaults.baseURL ?? '').replace(/\/api\/v1\/?$/, '');
  return `${origin}${path}`;
}

export function privateMediaImageSource(path: string) {
  const token = authToken.get();
  return {
    uri: resolveMediaUrl(path),
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  };
}
