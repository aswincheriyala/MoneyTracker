import { AnimatedModal } from '@/components/animated-modal';
import { getNeonGlow, MoneyThemeColors, Radii, useMoneyTheme } from '@/constants/money-theme';
import { CURRENCY_OPTIONS, CurrencyCode, CurrencyOption } from '@/lib/currency-preference';
import Feather from '@expo/vector-icons/Feather';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

interface CurrencyPickerModalProps {
  visible: boolean;
  selectedCode: CurrencyCode;
  onSelect: (code: CurrencyCode) => void;
  onClose: () => void;
}

export function CurrencyPickerModal({
  visible,
  selectedCode,
  onSelect,
  onClose,
}: CurrencyPickerModalProps) {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [query, setQuery] = useState('');

  const filteredOptions = useMemo(() => {
    const cleaned = query.trim().toLowerCase();
    if (!cleaned) return CURRENCY_OPTIONS;
    return CURRENCY_OPTIONS.filter(
      (option) =>
        option.code.toLowerCase().includes(cleaned) ||
        option.name.toLowerCase().includes(cleaned) ||
        option.symbol.toLowerCase().includes(cleaned),
    );
  }, [query]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  const handleSelect = (option: CurrencyOption) => {
    onSelect(option.code);
    setQuery('');
    onClose();
  };

  return (
    <AnimatedModal visible={visible} onClose={handleClose} maxHeight="78%">
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerBadge}>
            <Feather name="globe" size={16} color={theme.info} />
          </View>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Choose currency</Text>
            <Text style={styles.subtitle}>Used for displaying & entering amounts</Text>
          </View>
        </View>
        <Pressable
          onPress={handleClose}
          hitSlop={8}
          style={styles.closeButton}
          accessibilityRole="button"
          accessibilityLabel="Close currency picker"
        >
          <Feather name="x" size={16} color={theme.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.searchBox}>
        <Feather name="search" size={16} color={theme.textTertiary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search USD, Euro, Rupee, £..."
          placeholderTextColor={theme.textTertiary}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={6}>
            <Feather name="x" size={15} color={theme.textSecondary} />
          </Pressable>
        )}
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {filteredOptions.length === 0 ? (
          <Text style={styles.emptyText}>No matching currency found.</Text>
        ) : (
          filteredOptions.map((option) => {
            const isSelected = option.code === selectedCode;
            return (
              <Pressable
                key={option.code}
                style={({ pressed }) => [
                  styles.optionRow,
                  isSelected && styles.optionRowSelected,
                  pressed && styles.optionRowPressed,
                ]}
                onPress={() => handleSelect(option)}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
              >
                <View style={[styles.symbolBadge, isSelected && styles.symbolBadgeSelected]}>
                  <Text style={[styles.symbolText, isSelected && styles.symbolTextSelected]}>
                    {option.symbol}
                  </Text>
                </View>

                <View style={styles.optionMeta}>
                  <Text style={styles.optionName}>{option.name}</Text>
                  <Text style={[styles.optionCode, isSelected && styles.optionCodeSelected]}>
                    {option.code}
                  </Text>
                </View>

                {isSelected && (
                  <View style={styles.checkBadge}>
                    <Feather name="check" size={14} color={theme.onPrimary} />
                  </View>
                )}
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </AnimatedModal>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginTop: 4,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    headerBadge: {
      width: 38,
      height: 38,
      borderRadius: Radii.sm,
      backgroundColor: theme.infoSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerCopy: {
      flex: 1,
    },
    title: {
      color: theme.textPrimary,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    subtitle: {
      color: theme.textSecondary,
      fontSize: 12.5,
      marginTop: 1,
    },
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      backgroundColor: theme.inputBg,
      borderRadius: Radii.md,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      paddingHorizontal: 13,
      paddingVertical: 10,
    },
    searchInput: {
      flex: 1,
      color: theme.textPrimary,
      fontSize: 14,
      paddingVertical: 0,
    },
    list: {
      flexGrow: 0,
    },
    listContent: {
      gap: 8,
      paddingBottom: 4,
    },
    optionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 11,
      borderRadius: Radii.lg,
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    optionRowSelected: {
      borderColor: theme.primary,
      backgroundColor: theme.primarySoft,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.25)', 10) : {}),
    },
    optionRowPressed: {
      opacity: 0.84,
    },
    symbolBadge: {
      minWidth: 40,
      height: 40,
      paddingHorizontal: 8,
      borderRadius: Radii.sm,
      backgroundColor: theme.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    symbolBadgeSelected: {
      backgroundColor: theme.primary,
    },
    symbolText: {
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '800',
    },
    symbolTextSelected: {
      color: theme.onPrimary,
    },
    optionMeta: {
      flex: 1,
      gap: 2,
    },
    optionName: {
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    optionCode: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    optionCodeSelected: {
      color: theme.primaryText,
    },
    checkBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      color: theme.textSecondary,
      fontSize: 14,
      textAlign: 'center',
      paddingVertical: 28,
    },
  });
