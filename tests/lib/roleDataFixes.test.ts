import { indexedDB } from "fake-indexeddb";

import { getRole, listRoles, updateRoleStatus } from "../../src/lib/api";
import {
  addLocalInterviewStage,
  getLocalApplicationOps,
  upsertLocalApplicationOps,
} from "../../src/lib/localApplicationWorkflows";
import { createNumericId, deleteLocalWorkspaceDbForTests } from "../../src/lib/localData";
import { captureLocalRole } from "../../src/lib/localRoles";

async function captureTestRole(): Promise<number> {
  const captured = await captureLocalRole({
    title: "Platform Engineer",
    company: "Evergray",
    url: "https://example.com/roles/1",
    description: "Build the platform.",
  });
  return captured.role_id;
}

describe("role data fixes", () => {
  beforeAll(() => {
    Object.defineProperty(window, "indexedDB", { configurable: true, value: indexedDB });
  });

  beforeEach(async () => {
    await deleteLocalWorkspaceDbForTests();
  });

  it("loads saved application details and the stage timeline into role detail", async () => {
    const roleId = await captureTestRole();
    await upsertLocalApplicationOps(roleId, { source: "Referral", notes: "Met at meetup" });
    await addLocalInterviewStage(roleId, {
      stage: "technical",
      notes: "Panel",
      occurred_at: "2026-03-18T12:00:00.000Z",
    });

    const detail = await getRole(roleId);

    expect(detail.application_ops?.source).toBe("Referral");
    expect(detail.application_ops?.notes).toBe("Met at meetup");
    expect(detail.interview_stage_timeline?.map((event) => event.stage)).toEqual(["technical"]);
  });

  it("records status history only when the status changes", async () => {
    const roleId = await captureTestRole();

    await updateRoleStatus(roleId, "submitted");
    await updateRoleStatus(roleId, "submitted");
    await updateRoleStatus(roleId, "interviewing");

    const detail = await getRole(roleId);
    expect(detail.status_history.map((change) => [change.from_status, change.to_status])).toEqual([
      ["open", "submitted"],
      ["submitted", "interviewing"],
    ]);
  });

  it("joins pipeline signals into the roles list", async () => {
    const roleId = await captureTestRole();
    await addLocalInterviewStage(roleId, {
      stage: "technical",
      notes: null,
      occurred_at: "2026-03-18T12:00:00.000Z",
    });

    const [role] = await listRoles();

    expect(role.id).toBe(roleId);
    expect(role.current_interview_stage).toBe("technical");
    expect(typeof role.needs_attention).toBe("boolean");
  });

  it("stores cleared application fields as empty and keeps omitted ones", async () => {
    const roleId = await captureTestRole();
    await upsertLocalApplicationOps(roleId, { source: "LinkedIn", notes: "Initial" });

    await upsertLocalApplicationOps(roleId, { notes: null });

    const ops = await getLocalApplicationOps(roleId);
    expect(ops.notes).toBeNull();
    expect(ops.source).toBe("LinkedIn");
  });

  it("creates distinct numeric ids within the same millisecond", () => {
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1_000);

    const ids = [createNumericId(), createNumericId(), createNumericId()];

    expect(new Set(ids).size).toBe(3);
    expect(ids[2]).toBeGreaterThan(ids[0]);
    nowSpy.mockRestore();
  });

  it("gives roles captured back to back different ids", async () => {
    const first = await captureTestRole();
    const second = await captureTestRole();

    expect(second).not.toBe(first);
    expect(await listRoles()).toHaveLength(2);
  });
});
