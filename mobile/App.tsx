import { useState } from "react";
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { theme } from "./src/theme";
import AgendaScreen from "./src/screens/AgendaScreen";
import ClientsScreen from "./src/screens/ClientsScreen";
import SettingsScreen from "./src/screens/SettingsScreen";

// Navegación base (TDD §1.2): Bottom Tabs Agenda | Clientes | Ajustes.
// El MVP usa tabs propios con estado para mantener cero dependencias de
// navegación; al crecer se puede migrar a expo-router sin tocar las pantallas.

type Tab = "agenda" | "clientes" | "ajustes";

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: "agenda", label: "Agenda", icon: "📅" },
  { key: "clientes", label: "Clientes", icon: "👥" },
  { key: "ajustes", label: "Ajustes", icon: "⚙️" },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("agenda");

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.content}>
        {tab === "agenda" && <AgendaScreen />}
        {tab === "clientes" && <ClientsScreen />}
        {tab === "ajustes" && <SettingsScreen />}
      </View>
      <View style={styles.tabBar}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.key}
            style={styles.tabItem}
            onPress={() => setTab(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t.key }}
          >
            <Text style={styles.tabIcon}>{t.icon}</Text>
            <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.surface },
  content: { flex: 1 },
  tabBar: {
    flexDirection: "row",
    backgroundColor: theme.colors.card,
    paddingBottom: 8,
    paddingTop: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    minHeight: theme.hitbox,
    justifyContent: "center",
  },
  tabIcon: { fontSize: 20 },
  tabLabel: { color: theme.colors.textMuted, fontSize: 12, marginTop: 2 },
  tabLabelActive: { color: theme.colors.accent, fontWeight: "700" },
});
