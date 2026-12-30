export type ZernioCalendarSchedule = {
  id: string;
  studioPostId?: string;
  scheduledFor: string;
  contentType?: "feed" | "story";
  status: string;
  errorMessage?: string;
};

export const ZERNIO_STATUS_LABELS: Record<string, string> = {
  scheduled: "IG Agendado",
  pending_confirmation: "IG Confirmando",
  publishing: "IG Publicando",
  published: "IG Publicado",
  failed: "IG Falhou",
  cancelled: "IG Cancelado",
  partial: "IG Parcial",
  pending_approval: "IG Pendente",
  draft: "IG Rascunho",
};

export const ACTIVE_ZERNIO_STATUSES = new Set([
  "scheduled",
  "pending_confirmation",
  "pending_approval",
  "draft",
]);

const MIN_LEAD_MS = 10 * 60_000;

export function isActiveZernioSchedule(
  schedule?: ZernioCalendarSchedule,
): schedule is ZernioCalendarSchedule {
  return Boolean(schedule && ACTIVE_ZERNIO_STATUSES.has(schedule.status));
}

export function zernioContentType(
  schedule: Pick<ZernioCalendarSchedule, "contentType">,
): "feed" | "story" {
  return schedule.contentType === "story" ? "story" : "feed";
}

export function zernioContentLabel(
  schedule: Pick<ZernioCalendarSchedule, "contentType">,
): string {
  return zernioContentType(schedule) === "story" ? "Story" : "Feed";
}

export function zernioBadgeText(
  schedule: Pick<ZernioCalendarSchedule, "contentType">,
): string {
  return zernioContentType(schedule) === "story" ? "Story" : "IG";
}

export function zernioStatusLabel(
  schedule: Pick<ZernioCalendarSchedule, "status" | "contentType">,
): string {
  const base = ZERNIO_STATUS_LABELS[schedule.status] ?? schedule.status;
  return zernioContentType(schedule) === "story"
    ? base.replace(/^IG\b/, "IG Story")
    : base;
}

export function formatZernioTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function formatZernioDateTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  const day = date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return `${day} às ${formatZernioTime(iso)}`;
}

export function describeSchedule(
  schedule: Pick<ZernioCalendarSchedule, "contentType" | "scheduledFor">,
): string {
  return `${zernioContentLabel(schedule)} (${formatZernioDateTime(schedule.scheduledFor)})`;
}

export function describeScheduleList(
  schedules: Array<Pick<ZernioCalendarSchedule, "contentType" | "scheduledFor">>,
): string {
  const parts = schedules.map(describeSchedule);
  if (parts.length <= 1) return parts[0] ?? "";
  if (parts.length === 2) return `${parts[0]} e ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}

export function shiftIsoToLocalDate(iso: string, yyyyMmDd: string): string {
  const prev = new Date(iso);
  const [year, month, day] = yyyyMmDd.split("-").map(Number);
  const next = new Date(
    year || prev.getFullYear(),
    (month || 1) - 1,
    day || 1,
    Number.isFinite(prev.getTime()) ? prev.getHours() : 18,
    Number.isFinite(prev.getTime()) ? prev.getMinutes() : 0,
    0,
    0,
  );
  return next.toISOString();
}

function compareSchedules(a: ZernioCalendarSchedule, b: ZernioCalendarSchedule): number {
  const activeDiff = Number(isActiveZernioSchedule(b)) - Number(isActiveZernioSchedule(a));
  if (activeDiff !== 0) return activeDiff;
  const typeDiff = (zernioContentType(a) === "story" ? 1 : 0) - (zernioContentType(b) === "story" ? 1 : 0);
  if (typeDiff !== 0) return typeDiff;
  const timeDiff = a.scheduledFor.localeCompare(b.scheduledFor);
  if (timeDiff !== 0) return timeDiff;
  return a.id.localeCompare(b.id);
}

export function groupSchedulesByPostId(
  schedules: ZernioCalendarSchedule[],
): Map<string, ZernioCalendarSchedule[]> {
  const map = new Map<string, ZernioCalendarSchedule[]>();
  for (const schedule of schedules) {
    if (!schedule.studioPostId) continue;
    const list = map.get(schedule.studioPostId);
    if (list) list.push(schedule);
    else map.set(schedule.studioPostId, [schedule]);
  }
  for (const list of map.values()) {
    list.sort(compareSchedules);
  }
  return map;
}

/**
 * Selects which schedules to display as badges and status entries on a post chip:
 * - Always keeps all active schedules (e.g., Feed + Story in the same slot).
 * - For each contentType ("feed" | "story") without an active schedule, keeps the latest
 *   non-active schedule so failed/cancelled/published feedback stays visible.
 */
export function selectDisplaySchedules(
  schedules: ZernioCalendarSchedule[],
): ZernioCalendarSchedule[] {
  if (schedules.length <= 1) return schedules;
  const active = schedules.filter(isActiveZernioSchedule);
  const activeTypes = new Set(active.map(zernioContentType));
  const latestInactiveByType = new Map<"feed" | "story", ZernioCalendarSchedule>();

  for (const schedule of schedules) {
    if (ACTIVE_ZERNIO_STATUSES.has(schedule.status)) continue;
    const type = zernioContentType(schedule);
    if (activeTypes.has(type)) continue;
    const prev = latestInactiveByType.get(type);
    if (!prev || schedule.scheduledFor >= prev.scheduledFor) {
      latestInactiveByType.set(type, schedule);
    }
  }

  return [...active, ...latestInactiveByType.values()].sort((a, b) => {
    const typeDiff = (zernioContentType(a) === "story" ? 1 : 0) - (zernioContentType(b) === "story" ? 1 : 0);
    if (typeDiff !== 0) return typeDiff;
    const timeDiff = a.scheduledFor.localeCompare(b.scheduledFor);
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });
}

export function buildRescheduleConfirmMessage(
  activeSchedules: ZernioCalendarSchedule[],
  plannedDate: string,
): string {
  if (activeSchedules.length === 1) {
    const only = activeSchedules[0]!;
    const nextIso = shiftIsoToLocalDate(only.scheduledFor, plannedDate);
    return `Agendado no Instagram (${zernioContentLabel(only)}) para ${formatZernioDateTime(only.scheduledFor)}. Reagendar também no Instagram para ${formatZernioDateTime(nextIso)}?`;
  }
  const currentList = describeScheduleList(activeSchedules);
  const nextList = describeScheduleList(
    activeSchedules.map(s => ({
      contentType: s.contentType,
      scheduledFor: shiftIsoToLocalDate(s.scheduledFor, plannedDate),
    })),
  );
  return `Este post tem ${activeSchedules.length} agendamentos ativos no Instagram: ${currentList}. Reagendar todos no Instagram para ${nextList}?`;
}

export function buildRemoveDateConfirmMessage(
  activeSchedules: ZernioCalendarSchedule[],
): string {
  if (activeSchedules.length === 1) {
    const only = activeSchedules[0]!;
    return `Este post está agendado no Instagram (${describeSchedule(only)}). Remover a data vai cancelar o envio no Instagram (o post continua salvo). Deseja cancelar o envio?`;
  }
  return `Este post tem ${activeSchedules.length} agendamentos ativos no Instagram (${describeScheduleList(activeSchedules)}). Remover a data vai cancelar todos os envios no Instagram (o post continua salvo). Deseja cancelar todos os envios?`;
}

export function buildCancelConfirmMessage(
  activeSchedules: ZernioCalendarSchedule[],
): string {
  if (activeSchedules.length === 1) {
    const only = activeSchedules[0]!;
    return `Cancelar o envio no Instagram (${describeSchedule(only)})? O post continua salvo no Izibizi.`;
  }
  return `Cancelar os ${activeSchedules.length} envios no Instagram (${describeScheduleList(activeSchedules)})? O post continua salvo no Izibizi.`;
}

export function buildTrashConfirmMessage(
  activeSchedules: Array<Pick<ZernioCalendarSchedule, "contentType" | "scheduledFor">>,
): string {
  if (activeSchedules.length <= 1) {
    const only = activeSchedules[0];
    const when = only ? describeSchedule(only) : "em breve";
    return `Este post ainda está agendado no Instagram (${when}). Deseja cancelar o envio no Instagram e mover o post para a lixeira?`;
  }
  return `Este post ainda tem ${activeSchedules.length} agendamentos ativos no Instagram (${describeScheduleList(activeSchedules)}). Deseja cancelar todos os envios no Instagram e mover o post para a lixeira?`;
}

export type RescheduleAllResult =
  | { ok: true; updatedIds: string[] }
  | {
      ok: false;
      reason: "lead_time" | "failed";
      message: string;
      failed: ZernioCalendarSchedule[];
      revertedIds: string[];
      rollbackFailed: ZernioCalendarSchedule[];
    };

export async function rescheduleAllZernioSchedules(
  activeSchedules: ZernioCalendarSchedule[],
  plannedDate: string,
  rescheduleOne: (scheduleId: string, scheduledFor: string) => Promise<boolean>,
  nowMs: number = Date.now(),
): Promise<RescheduleAllResult> {
  const plan = activeSchedules.map(schedule => ({
    schedule,
    nextIso: shiftIsoToLocalDate(schedule.scheduledFor, plannedDate),
  }));

  const tooSoon = plan.filter(item => Date.parse(item.nextIso) < nowMs + MIN_LEAD_MS);
  if (tooSoon.length > 0) {
    return {
      ok: false,
      reason: "lead_time",
      message: "Para reagendar no Instagram, escolha uma data com pelo menos 10 minutos de antecedência.",
      failed: tooSoon.map(item => item.schedule),
      revertedIds: [],
      rollbackFailed: [],
    };
  }

  const moved: Array<{ schedule: ZernioCalendarSchedule; nextIso: string }> = [];
  const failed: ZernioCalendarSchedule[] = [];

  for (const item of plan) {
    let ok = false;
    try {
      ok = await rescheduleOne(item.schedule.id, item.nextIso);
    } catch {
      ok = false;
    }
    if (ok) {
      moved.push(item);
    } else {
      failed.push(item.schedule);
    }
  }

  if (failed.length === 0) {
    return { ok: true, updatedIds: moved.map(item => item.schedule.id) };
  }

  const revertedIds: string[] = [];
  const rollbackFailed: ZernioCalendarSchedule[] = [];
  for (const item of moved) {
    let reverted = false;
    try {
      reverted = await rescheduleOne(item.schedule.id, item.schedule.scheduledFor);
    } catch {
      reverted = false;
    }
    if (reverted) revertedIds.push(item.schedule.id);
    else rollbackFailed.push(item.schedule);
  }

  const failedText = describeScheduleList(failed);
  let message = `Não foi possível reagendar ${failedText} no Instagram. O dia anterior foi mantido.`;
  if (rollbackFailed.length > 0) {
    message += ` Atenção: ${describeScheduleList(rollbackFailed)} já mudou de horário na Zernio — verifique antes de tentar novamente.`;
  }

  return {
    ok: false,
    reason: "failed",
    message,
    failed,
    revertedIds,
    rollbackFailed,
  };
}

export type CancelAllResult =
  | { ok: true; cancelledIds: string[] }
  | {
      ok: false;
      message: string;
      cancelledIds: string[];
      failed: ZernioCalendarSchedule[];
    };

export async function cancelAllZernioSchedules(
  activeSchedules: ZernioCalendarSchedule[],
  cancelOne: (scheduleId: string) => Promise<boolean>,
  context: "remove_date" | "cancel_only",
): Promise<CancelAllResult> {
  const cancelledIds: string[] = [];
  const failed: ZernioCalendarSchedule[] = [];

  for (const schedule of activeSchedules) {
    let ok = false;
    try {
      ok = await cancelOne(schedule.id);
    } catch {
      ok = false;
    }
    if (ok) cancelledIds.push(schedule.id);
    else failed.push(schedule);
  }

  if (failed.length === 0) {
    return { ok: true, cancelledIds };
  }

  const failedText = describeScheduleList(failed);
  const suffix = context === "remove_date"
    ? " O dia anterior foi mantido."
    : cancelledIds.length > 0
      ? " Os demais envios foram cancelados."
      : " O envio continua agendado.";

  return {
    ok: false,
    message: `Não foi possível cancelar ${failedText} no Instagram.${suffix}`,
    cancelledIds,
    failed,
  };
}
