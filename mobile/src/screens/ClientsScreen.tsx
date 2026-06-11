import { useEffect, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { fetchAgenda } from "../api";
import { theme } from "../theme";
import type { Appointment } from "../types";

// MVP: la lista de clientes se deriva de las citas del día. Con la tabla
// `clients` dedicada (post-MVP) esta pantalla pasará a paginar el historial.

interface ClientRow {
  name: string;
  phone: string;
  visits: number;
}

export default function ClientsScreen() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    fetchAgenda(today)
      .then((d) => setAppointments(d.appointments))
      .catch((e) => setError(e instanceof Error ? e.message : "Error de red"));
  }, []);

  const clients = useMemo<ClientRow[]>(() => {
    const map = new Map<string, ClientRow>();
    for (const a of appointments) {
      const key = a.clientPhone || a.clientName;
      const row = map.get(key) ?? { name: a.clientName, phone: a.clientPhone, visits: 0 };
      row.visits += 1;
      map.set(key, row);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [appointments]);

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Clientes</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <FlatList
        data={clients}
        keyExtractor={(c) => c.phone || c.name}
        ListEmptyComponent={
          !error ? <Text style={styles.empty}>Aún no hay clientes hoy</Text> : null
        }
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              {item.phone ? <Text style={styles.phone}>{item.phone}</Text> : null}
            </View>
            <Text style={styles.visits}>
              {item.visits} {item.visits === 1 ? "cita" : "citas"}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  title: { color: theme.colors.text, fontSize: 22, fontWeight: "700", marginVertical: 12 },
  empty: { color: theme.colors.textMuted, textAlign: "center", marginTop: 48 },
  error: { color: theme.colors.danger, marginBottom: 8 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius,
    padding: 14,
    marginBottom: 8,
    gap: 12,
  },
  avatar: {
    width: theme.hitbox,
    height: theme.hitbox,
    borderRadius: theme.hitbox / 2,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: theme.colors.accent, fontWeight: "700", fontSize: 18 },
  name: { color: theme.colors.text, fontWeight: "700" },
  phone: { color: theme.colors.textMuted, fontSize: 12, marginTop: 2 },
  visits: { color: theme.colors.textMuted, fontSize: 12 },
});
