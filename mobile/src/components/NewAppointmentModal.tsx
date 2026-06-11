import { useMemo, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { createWalkIn } from "../api";
import { theme } from "../theme";
import type { Service, Staff } from "../types";

// Registro de cita manual (walk-in) en 2 toques: elegir servicio y guardar.
// La hora propuesta por defecto es "ahora" redondeada al bloque siguiente.

interface Props {
  visible: boolean;
  staff: Staff[];
  services: Service[];
  defaultStaffId: string | null;
  onClose: () => void;
  onCreated: () => void;
}

function nextBlockISO(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + (30 - (d.getMinutes() % 30)));
  return d.toISOString();
}

export default function NewAppointmentModal({
  visible,
  staff,
  services,
  defaultStaffId,
  onClose,
  onCreated,
}: Props) {
  const [serviceId, setServiceId] = useState<string | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("Walk-in");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveStaffId = staffId ?? defaultStaffId ?? staff[0]?.id ?? null;
  const startTime = useMemo(nextBlockISO, [visible]);

  async function save() {
    if (!serviceId || !effectiveStaffId) {
      setError("Elige un servicio");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createWalkIn({
        staffId: effectiveStaffId,
        serviceId,
        clientName: clientName.trim() || "Walk-in",
        startTime,
      });
      setServiceId(null);
      onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo crear la cita");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Nueva cita ahora</Text>
          <Text style={styles.subtitle}>
            {new Date(startTime).toLocaleTimeString("es-CL", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>

          <TextInput
            value={clientName}
            onChangeText={setClientName}
            placeholder="Nombre del cliente"
            placeholderTextColor={theme.colors.textMuted}
            style={styles.input}
          />

          <ScrollView style={styles.list}>
            {services.map((s) => {
              const active = s.id === serviceId;
              return (
                <TouchableOpacity
                  key={s.id}
                  onPress={() => setServiceId(s.id)}
                  style={[styles.option, active && styles.optionActive]}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {s.name} · {s.durationMin} min
                  </Text>
                </TouchableOpacity>
              );
            })}
            {staff.length > 1 && (
              <View style={styles.staffRow}>
                {staff.map((s) => {
                  const active = s.id === effectiveStaffId;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      onPress={() => setStaffId(s.id)}
                      style={[styles.staffChip, active && styles.optionActive]}
                    >
                      <Text style={[styles.optionText, active && styles.optionTextActive]}>
                        {s.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </ScrollView>

          {error && <Text style={styles.error}>{error}</Text>}

          <TouchableOpacity style={styles.saveBtn} onPress={save} disabled={busy}>
            <Text style={styles.saveBtnText}>{busy ? "Guardando…" : "Guardar cita"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
            <Text style={styles.cancelBtnText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: "80%",
  },
  title: { color: theme.colors.text, fontSize: 20, fontWeight: "700" },
  subtitle: { color: theme.colors.accent, fontSize: 16, marginTop: 2, fontWeight: "600" },
  input: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius,
    color: theme.colors.text,
    minHeight: theme.hitbox,
    paddingHorizontal: 14,
    marginTop: 14,
  },
  list: { marginTop: 12 },
  option: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius,
    minHeight: theme.hitbox,
    justifyContent: "center",
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  optionActive: { backgroundColor: theme.colors.accent },
  optionText: { color: theme.colors.text, fontWeight: "600" },
  optionTextActive: { color: theme.colors.onAccent },
  staffRow: { flexDirection: "row", gap: 8, marginTop: 4, flexWrap: "wrap" },
  staffChip: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius,
    minHeight: theme.hitbox,
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  error: { color: theme.colors.danger, marginTop: 8 },
  saveBtn: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  saveBtnText: { color: theme.colors.onAccent, fontWeight: "700", fontSize: 16 },
  cancelBtn: { alignItems: "center", justifyContent: "center", minHeight: theme.hitbox },
  cancelBtnText: { color: theme.colors.textMuted },
});
