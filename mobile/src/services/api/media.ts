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

export async function captureImageAsset(): Promise<ImagePicker.ImagePickerAsset | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error('Allow camera access to take a photo.');
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.8,
  });
  return result.canceled ? null : (result.assets[0] ?? null);
}

export async function uploadImage(
  entityType: MediaEntity,
  entityId: number | string,
  asset: ImagePicker.ImagePickerAsset,
): Promise<UploadedMedia> {
  const mime = (asset.mimeType || 'image/jpeg').toLowerCase() === 'image/jpg'
    ? 'image/jpeg'
    : asset.mimeType || 'image/jpeg';
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const webFile = (asset as ImagePicker.ImagePickerAsset & { file?: Blob }).file;
  const body = new FormData() as NativeMultipartFormData;
  body.append('entity_type', entityType);
  body.append('entity_id', String(entityId));
  if (webFile) {
    (body as FormData).append('file', webFile, asset.fileName || `upload-${Date.now()}.${ext}`);
  } else {
    body.append('file', {
      uri: asset.uri,
      name: asset.fileName || `upload-${Date.now()}.${ext}`,
      type: mime,
    });
  }
  const response = await http.post<UploadedMedia>('/media/upload', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export function resolveMediaUrl(path: string): string {
  const origin = (http.defaults.baseURL ?? '').replace(/\/api\/v1\/?$/, '');
  const trimmed = path.trim();
  const apiMediaMatch = trimmed.match(/^https?:\/\/(?:10\.0\.2\.2|localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(?::\d+)?(\/api\/v1\/media\/.+)$/i);
  if (apiMediaMatch) {
    return `${origin}${apiMediaMatch[1]}`;
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (!trimmed.startsWith('/')) return `${origin}/${trimmed}`;
  return `${origin}${trimmed}`;
}

export function mediaImageSource(path: string) {
  const uri = resolveMediaUrl(path);
  const token = authToken.get();
  const isApiMedia = /\/api\/v1\/media\//i.test(uri);
  return {
    uri,
    ...(isApiMedia && token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  };
}

export function privateMediaImageSource(path: string) {
  return mediaImageSource(path);
}
