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
 * Circular avatar framed by a subtle gradient ring showing the user's photo when
 * available, falling back cleanly to a high-contrast monogram.
 */
export function UserAvatar({ uri, fallbackText, size = 38 }: UserAvatarProps) {
  const theme = useMoneyTheme();
  const [failedUri, setFailedUri] = useState<string | null>(null);

  const trimmedUri = uri?.trim();
  const showImage = Boolean(trimmedUri && failedUri !== trimmedUri);
  const ringThickness = size >= 52 ? 2.5 : 2;
  const innerPad = 1.5;
  const outerSize = size + (ringThickness + innerPad) * 2;

  return (
    <View
      style={[
        styles.gradientRing,
        {
          width: outerSize,
          height: outerSize,
          borderRadius: outerSize / 2,
          padding: ringThickness,
          backgroundColor: theme.primary,
          experimental_backgroundImage: theme.gradients.heroFinance,
        },
      ]}
    >
      <View
        style={[
          styles.innerHalo,
          {
            borderRadius: (outerSize - ringThickness * 2) / 2,
            padding: innerPad,
            backgroundColor: theme.background,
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
              backgroundColor: theme.primary,
              experimental_backgroundImage: theme.gradients.heroNotes,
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
                  color: theme.onPrimary,
                  fontSize: Math.round(size * 0.41),
                },
              ]}
            >
              {fallbackText}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gradientRing: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerHalo: {
    justifyContent: 'center',
    alignItems: 'center',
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
