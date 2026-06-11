import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { fetchAgenda } from "../api";
import { theme } from "../theme";
import type { Service, Tenant } from "../types";

// Ajustes (MVP): información del negocio, link público de reservas y catálogo
// de servicios. La edición de servicios/horarios llega en la siguiente iteración.

export default function SettingsScreen() {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    fetchAgenda(today)
      .then((d) => {
        setTenant(d.tenant);
        setServices(d.services);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Error de red"));
  }, []);

  return (
    <ScrollView style={styles.root}>
      <Text style={styles.title}>Ajustes</Text>
      {error && <Text style={styles.error}>{error}</Text>}

      {tenant && (
        <View style={styles.card}>
          <Text style={styles.label}>Negocio</Text>
          <Text style={styles.value}>{tenant.name}</Text>
          <Text style={styles.label}>Link público de reservas</Text>
          <Text style={styles.link}>app.tu-saas.com/{tenant.slug}</Text>
        </View>
      )}

      <Text style={styles.section}>Servicios</Text>
      {services.map((s) => (
        <View key={s.id} style={styles.serviceRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.value}>{s.name}</Text>
            <Text style={styles.label}>{s.durationMin} min</Text>
          </View>
          <Text style={styles.price}>
            {s.price != null ? `$${Math.round(s.price).toLocaleString("es-CL")}` : "—"}
          </Text>
        </View>
      ))}

      <Text style={styles.footer}>AgendApp · plan $2.000 CLP/mes</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  title: { color: theme.colors.text, fontSize: 22, fontWeight: "700", marginVertical: 12 },
  error: { color: theme.colors.danger, marginBottom: 8 },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius,
    padding: 16,
    gap: 4,
    marginBottom: 16,
  },
  label: { color: theme.colors.textMuted, fontSize: 12, marginTop: 6 },
  value: { color: theme.colors.text, fontWeight: "600", fontSize: 16 },
  link: { color: theme.colors.accent, fontWeight: "600" },
  section: {
    color: theme.colors.textMuted,
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
  },
  serviceRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius,
    padding: 14,
    marginBottom: 8,
  },
  price: { color: theme.colors.accent, fontWeight: "700" },
  footer: { color: theme.colors.textMuted, textAlign: "center", marginVertical: 24, fontSize: 12 },
});
