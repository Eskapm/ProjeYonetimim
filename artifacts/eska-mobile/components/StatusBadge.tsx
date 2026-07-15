import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useColors } from "@/hooks/useColors";

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  active: { label: "Aktif", color: "#1a7a4a", bg: "#dcf5e7" },
  planning: { label: "Planlama", color: "#d4820a", bg: "#fef3d4" },
  completed: { label: "Tamamlandı", color: "#0d6dc5", bg: "#e3edf7" },
  on_hold: { label: "Beklemede", color: "#6b7a8d", bg: "#e8edf2" },
  cancelled: { label: "İptal", color: "#c0392b", bg: "#fde8e8" },
  income: { label: "Gelir", color: "#1a7a4a", bg: "#dcf5e7" },
  expense: { label: "Gider", color: "#c0392b", bg: "#fde8e8" },
};

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const colors = useColors();
  const config = STATUS_MAP[status] ?? {
    label: status,
    color: colors.mutedForeground,
    bg: colors.muted,
  };
  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <Text style={[styles.text, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 12,
    fontWeight: "600",
  },
});
