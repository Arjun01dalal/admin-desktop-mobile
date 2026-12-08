import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

import { validateBalanceImageFile } from '@astro/shared/dailyAccountReport';

import type { BalanceImagePart } from './api';

/** Library pick + jpeg/png/webp ≤10MB check for DAR screenshots (balance + payment proof). */
export async function pickDarImage(baseName: string): Promise<BalanceImagePart | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert('Permission needed', 'Allow photo library access to attach a screenshot.');
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.85,
  });
  if (result.canceled || !result.assets?.[0]) return null;
  const asset = result.assets[0];
  const type = asset.mimeType || 'image/jpeg';
  const size = asset.fileSize || 0;
  const err = validateBalanceImageFile({ type, size: size || 1 });
  if (err && size > 0) {
    Alert.alert('Invalid image', err);
    return null;
  }
  return {
    uri: asset.uri,
    name: asset.fileName || `${baseName}.${type.includes('png') ? 'png' : 'jpg'}`,
    type,
    size,
  };
}
