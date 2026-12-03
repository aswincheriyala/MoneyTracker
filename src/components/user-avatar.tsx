import { useMoneyTheme } from '@/constants/money-theme';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface UserAvatarProps {
  uri?: string;
  fallbackText: string;
  size?: number;
}

/**
 * Circular avatar inside a pine ring that shows the user's photo when available
 * and falls back to an initial monogram if unset or if loading fails.
 */
export function UserAvatar({ uri, fallbackText, size = 38 }: UserAvatarProps) {
  const theme = useMoneyTheme();
  const [failedUri, setFailedUri] = useState<string | null>(null);

  const trimmedUri = uri?.trim();
  const showImage = Boolean(trimmedUri && failedUri !== trimmedUri);
  const ringPadding = size >= 50 ? 3 : 2.5;
  const ringRadius = (size + ringPadding * 2 + 4) / 2;

  return (
    <View
      style={[
        styles.ring,
        {
          borderColor: theme.pine,
          padding: ringPadding,
          borderRadius: ringRadius,
        },
      ]}
    >
      <View
        style={[
          styles.avatar,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: theme.pine,
          },
        ]}
        accessibilityElementsHidden
      >
        {showImage ? (
          <Image
            source={{ uri: trimmedUri }}
            style={{ width: size, height: size }}
            contentFit="cover"
            transition={150}
            onError={() => {
              if (trimmedUri) setFailedUri(trimmedUri);
            }}
          />
        ) : (
          <Text
            style={[
              styles.initial,
              {
                color: theme.surface,
                fontSize: Math.round(size * 0.41),
              },
            ]}
          >
            {fallbackText}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    borderWidth: 1.5,
  },
  avatar: {
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  initial: {
    fontWeight: '800',
  },
});
