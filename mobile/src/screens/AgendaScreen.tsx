import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { fetchAgenda } from "../api";
import { theme } from "../theme";
import type { AgendaResponse, Appointment } from "../types";
import NewAppointmentModal from "../components/NewAppointmentModal";

// Dashboard del profesional (TDD §1.2): timeline vertical del día, Top Tab
// Bar deslizable para cambiar de empleado y FAB para walk-ins en 2 toques.

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export default function AgendaScreen() {
  const [date, setDate] = useState(todayISO());
  const [data, setData] = useState<AgendaResponse | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showFabModal, setShowFabModal] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const agenda = await fetchAgenda(date);
      setData(agenda);
      setStaffId((prev) => prev ?? agenda.staff[0]?.id ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error de red");
    } finally {
      setRefreshing(false);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  const appointments = useMemo(
    () =>
      (data?.appointments ?? [])
        .filter((a) => a.staffId === staffId && a.status !== "CANCELED")
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [data, staffId]
  );

  if (!data && !error) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.colors.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Agenda · {date}</Text>

      {/* Top Tab Bar deslizable por empleado */}
      {data && data.staff.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.staffBar}
          contentContainerStyle={styles.staffBarContent}
        >
          {data.staff.map((s) => {
            const active = s.id === staffId;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => setStaffId(s.id)}
                style={[styles.staffTab, active && styles.staffTabActive]}
              >
                <Text style={[styles.staffTabText, active && styles.staffTabTextActive]}>
                  {s.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      {/* Timeline vertical */}
      <ScrollView
        style={styles.timeline}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={theme.colors.accent}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
          />
        }
      >
        {appointments.length === 0 && !error && (
          <Text style={styles.empty}>Sin citas para este día ✨</Text>
        )}
        {appointments.map((a) => (
          <TimelineItem
            key={a.id}
            appt={a}
            serviceName={data?.services.find((s) => s.id === a.serviceId)?.name ?? "Cita"}
          />
        ))}
        <View style={{ height: 96 }} />
      </ScrollView>

      {/* Quick Action FAB: registrar walk-in en 2 toques */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowFabModal(true)}
        accessibilityLabel="Nueva cita manual"
      >
        <Text style={styles.fabIcon}>＋</Text>
      </TouchableOpacity>

      {data && (
        <NewAppointmentModal
          visible={showFabModal}
          staff={data.staff}
          services={data.services}
          defaultStaffId={staffId}
          onClose={() => setShowFabModal(false)}
          onCreated={() => {
            setShowFabModal(false);
            load();
          }}
        />
      )}
    </View>
  );
}

function TimelineItem({ appt, serviceName }: { appt: Appointment; serviceName: string }) {
  const time = (iso: string) =>
    new Date(iso).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  return (
    <View style={styles.item}>
      <View style={styles.itemTime}>
        <Text style={styles.itemTimeText}>{time(appt.startTime)}</Text>
        <Text style={styles.itemTimeMuted}>{time(appt.endTime)}</Text>
      </View>
      <View style={[styles.itemCard, appt.status === "PENDING" && styles.itemCardPending]}>
        <Text style={styles.itemClient}>{appt.clientName}</Text>
        <Text style={styles.itemService}>{serviceName}</Text>
        {appt.clientPhone ? <Text style={styles.itemPhone}>{appt.clientPhone}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { color: theme.colors.text, fontSize: 22, fontWeight: "700", marginTop: 12 },
  staffBar: { flexGrow: 0, marginTop: 12 },
  staffBarContent: { gap: 8 },
  staffTab: {
    minHeight: theme.hitbox,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: theme.radius,
    backgroundColor: theme.colors.card,
  },
  staffTabActive: { backgroundColor: theme.colors.accent },
  staffTabText: { color: theme.colors.textMuted, fontWeight: "600" },
  staffTabTextActive: { color: theme.colors.onAccent },
  timeline: { flex: 1, marginTop: 16 },
  empty: { color: theme.colors.textMuted, textAlign: "center", marginTop: 48 },
  error: { color: theme.colors.danger, marginTop: 12 },
  item: { flexDirection: "row", marginBottom: 12 },
  itemTime: { width: 56, alignItems: "flex-end", paddingRight: 12, paddingTop: 4 },
  itemTimeText: { color: theme.colors.text, fontWeight: "700" },
  itemTimeMuted: { color: theme.colors.textMuted, fontSize: 12 },
  itemCard: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius,
    padding: 14,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.accent,
  },
  itemCardPending: { borderLeftColor: theme.colors.textMuted },
  itemClient: { color: theme.colors.text, fontWeight: "700", fontSize: 16 },
  itemService: { color: theme.colors.textMuted, marginTop: 2 },
  itemPhone: { color: theme.colors.textMuted, marginTop: 2, fontSize: 12 },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.colors.accent,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
  },
  fabIcon: { fontSize: 28, color: theme.colors.onAccent, fontWeight: "700" },
});
