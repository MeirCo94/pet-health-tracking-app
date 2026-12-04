import { dogInitial } from '@watchdog/shared';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { useTheme } from '../lib/theme';

/** A round photo of the dog, or the first letter of its name when there is no photo. */
export function DogAvatar({ name, url, size = 96 }: { name: string; url: string | null; size?: number }) {
  const theme = useTheme();
  // If the photo fails to load, fall back to the letter instead of showing a broken image.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = url !== null && failedUrl !== url;
  return (
    <View
      accessibilityLabel={showPhoto ? `Photo of ${name}` : `${name}, no photo`}
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.background, borderColor: theme.border }]}
    >
      {showPhoto ? (
        <Image source={{ uri: url }} onError={() => setFailedUrl(url)} style={{ width: size, height: size }} resizeMode="cover" />
      ) : (
        <Text style={{ color: theme.muted, fontSize: size * 0.42, fontWeight: '600' }}>{dogInitial(name)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1 },
});
