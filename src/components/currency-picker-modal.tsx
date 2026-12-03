import { AnimatedModal } from '@/components/animated-modal';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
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
        <View>
          <Text style={styles.title}>Choose currency</Text>
          <Text style={styles.subtitle}>Used for displaying and entering amounts</Text>
        </View>
        <Pressable
          onPress={handleClose}
          hitSlop={8}
          style={styles.closeButton}
          accessibilityRole="button"
          accessibilityLabel="Close currency picker"
        >
          <Feather name="x" size={18} color={theme.muted} />
        </Pressable>
      </View>

      <View style={styles.searchBox}>
        <Feather name="search" size={16} color={theme.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search USD, Euro, Rupee, £..."
          placeholderTextColor={theme.quiet}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={6}>
            <Feather name="x" size={15} color={theme.muted} />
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
                  <Text style={styles.optionCode}>{option.code}</Text>
                </View>

                {isSelected && (
                  <View style={styles.checkBadge}>
                    <Feather name="check" size={14} color={theme.surface} />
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
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    title: {
      color: theme.ink,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    subtitle: {
      color: theme.muted,
      fontSize: 13,
      marginTop: 2,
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
      gap: 10,
      backgroundColor: theme.canvas,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 12,
      height: 44,
    },
    searchInput: {
      flex: 1,
      color: theme.ink,
      fontSize: 14,
      fontWeight: '500',
    },
    list: {
      maxHeight: 340,
    },
    listContent: {
      gap: 8,
      paddingBottom: 6,
    },
    optionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.canvas,
    },
    optionRowSelected: {
      borderColor: theme.pine,
      backgroundColor: theme.surfaceSoft,
    },
    optionRowPressed: {
      opacity: 0.85,
    },
    symbolBadge: {
      minWidth: 44,
      height: 36,
      paddingHorizontal: 8,
      borderRadius: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    symbolBadgeSelected: {
      backgroundColor: theme.pine,
      borderColor: theme.pine,
    },
    symbolText: {
      color: theme.ink,
      fontSize: 14,
      fontWeight: '800',
    },
    symbolTextSelected: {
      color: theme.surface,
    },
    optionMeta: {
      flex: 1,
    },
    optionName: {
      color: theme.ink,
      fontSize: 15,
      fontWeight: '700',
    },
    optionCode: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '600',
    },
    checkBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: theme.pine,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyText: {
      color: theme.muted,
      fontSize: 14,
      textAlign: 'center',
      paddingVertical: 24,
    },
  });
