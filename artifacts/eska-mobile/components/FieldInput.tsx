import React from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";
import { useColors } from "@/hooks/useColors";

interface FieldInputProps extends Omit<TextInputProps, "style"> {
  label: string;
  style?: ViewStyle;
  required?: boolean;
  hint?: string;
}

export function FieldInput({ label, style, required, hint, ...props }: FieldInputProps) {
  const colors = useColors();
  return (
    <View style={[styles.wrapper, style]}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>
        {label}
        {required && <Text style={{ color: colors.destructive }}> *</Text>}
      </Text>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            color: colors.foreground,
            borderRadius: colors.radius - 2,
          },
          props.multiline && { height: 88, textAlignVertical: "top" },
        ]}
        placeholderTextColor={colors.mutedForeground}
        {...props}
      />
      {hint && (
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>{hint}</Text>
      )}
    </View>
  );
}

interface SelectOption {
  label: string;
  value: string;
}

interface FieldSelectProps {
  label: string;
  value: string;
  options: SelectOption[];
  onSelect: (value: string) => void;
  style?: ViewStyle;
  required?: boolean;
}

export function FieldSelect({ label, value, options, onSelect, style, required }: FieldSelectProps) {
  const colors = useColors();
  const selected = options.find((o) => o.value === value);

  return (
    <View style={[styles.wrapper, style]}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>
        {label}
        {required && <Text style={{ color: colors.destructive }}> *</Text>}
      </Text>
      <View
        style={[
          styles.selectContainer,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
            borderRadius: colors.radius - 2,
          },
        ]}
      >
        <View style={styles.optionsRow}>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[
                styles.option,
                {
                  backgroundColor:
                    value === opt.value ? colors.primary : colors.background,
                  borderRadius: colors.radius - 4,
                },
              ]}
              onPress={() => onSelect(opt.value)}
            >
              <Text
                style={[
                  styles.optionText,
                  {
                    color:
                      value === opt.value
                        ? colors.primaryForeground
                        : colors.foreground,
                    fontWeight: value === opt.value ? "600" : "400",
                  },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: { fontSize: 13, fontWeight: "500" },
  input: {
    height: 48,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  hint: { fontSize: 11, marginTop: 2 },
  selectContainer: {
    borderWidth: 1,
    padding: 6,
  },
  optionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  optionText: { fontSize: 13 },
});
