import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildCancelConfirmMessage,
  buildRemoveDateConfirmMessage,
  buildRescheduleConfirmMessage,
  cancelAllZernioSchedules,
  groupSchedulesByPostId,
  rescheduleAllZernioSchedules,
  selectDisplaySchedules,
  type ZernioCalendarSchedule,
} from "./calendarSchedules";

const FEED: ZernioCalendarSchedule = {
  id: "sched-feed",
  studioPostId: "post-1",
  scheduledFor: "2026-12-31T21:00:00.000Z",
  contentType: "feed",
  status: "scheduled",
};

const STORY: ZernioCalendarSchedule = {
  id: "sched-story",
  studioPostId: "post-1",
  scheduledFor: "2026-12-31T21:00:00.000Z",
  contentType: "story",
  status: "scheduled",
};

test("Feed + Story do mesmo post no mesmo slot ficam agrupados por studioPostId", () => {
  const map = groupSchedulesByPostId([FEED, STORY]);
  const list = map.get("post-1") ?? [];
  assert.equal(list.length, 2);
  assert.deepEqual(
    list.map(item => item.id).sort(),
    ["sched-feed", "sched-story"],
  );
});

test("Calendário exibe os dois chips (Feed e Story) quando ambos estão ativos", () => {
  const display = selectDisplaySchedules([FEED, STORY]);
  assert.equal(display.length, 2);
  assert.deepEqual(
    display.map(item => item.contentType).sort(),
    ["feed", "story"],
  );
});

test("reagendar atinge Feed e Story e mantém o dia anterior quando um falha", async () => {
  const calls: Array<{ id: string; iso: string }> = [];
  const result = await rescheduleAllZernioSchedules(
    [FEED, STORY],
    "2026-12-30",
    async (id, iso) => {
      calls.push({ id, iso });
      if (id === "sched-story") return true;
      // Feed move primeiro, depois precisa de rollback para o horário antigo.
      if (iso === FEED.scheduledFor) return true;
      return false;
    },
  );
  assert.equal(result.ok, false);
  assert.equal(result.reason, "failed");
  if (!result.ok && result.reason === "failed") {
    assert.deepEqual(result.failed.map(item => item.id), ["sched-feed"]);
    // Story moveu e voltou ao horário antigo (rollback), sem órfão no horário novo.
    assert.ok(calls.some(call => call.id === "sched-story" && call.iso === STORY.scheduledFor));
    assert.match(result.message, /dia anterior foi mantido/);
  } else {
    assert.fail("esperava falha parcial com rollback");
  }
});

test("reagendar com sucesso move os dois sem órfão", async () => {
  const result = await rescheduleAllZernioSchedules(
    [FEED, STORY],
    "2026-12-30",
    async () => true,
  );
  assert.equal(result.ok, true);
  if (result.ok) assert.deepEqual(result.updatedIds.sort(), ["sched-feed", "sched-story"]);
});

test("cancelar atinge os dois e informa qual falhou", async () => {
  const result = await cancelAllZernioSchedules(
    [FEED, STORY],
    async id => id !== "sched-story",
    "cancel_only",
  );
  assert.equal(result.ok, false);
  assert.deepEqual(result.cancelledIds, ["sched-feed"]);
  assert.deepEqual(result.failed.map(item => item.id), ["sched-story"]);
  assert.match(result.message, /Story/);
});

test("mensagens de confirmação citam todos os agendamentos ativos", () => {
  assert.match(buildRescheduleConfirmMessage([FEED, STORY], "2026-12-30"), /2 agendamentos/);
  assert.match(buildRemoveDateConfirmMessage([FEED, STORY]), /cancelar todos/);
  assert.match(buildCancelConfirmMessage([FEED, STORY]), /2 envios/);
});
