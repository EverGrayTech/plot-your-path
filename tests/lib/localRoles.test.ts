import {
  captureLocalRole,
  getLocalRole,
  getLocalSkill,
  listLocalRoles,
  listLocalSkills,
  updateLocalRoleStatus,
} from "../../src/lib/localRoles";

import { indexedDB } from "fake-indexeddb";

describe("localRoles migration foundation", () => {
  beforeAll(() => {
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: indexedDB,
    });
  });

  it("captures a role locally and lists it", async () => {
    const captured = await captureLocalRole({
      title: "Platform Engineer",
      company: "Evergray",
      url: null,
      description: "TypeScript\nReact\nTesting",
    });

    const roles = await listLocalRoles();
    expect(captured.status).toBe("success");
    expect(roles.some((role) => role.id === captured.role_id)).toBe(true);
  });

  it("returns role and skill detail from local records", async () => {
    const captured = await captureLocalRole({
      title: "Frontend Engineer",
      company: "Evergray",
      url: null,
      description: "React\nAccessibility",
    });

    const role = await getLocalRole(captured.role_id);

    expect(role.title).toBe("Frontend Engineer");
    expect(role.company.name).toBe("Evergray");
    expect(role.description_md).toBe("React\nAccessibility");
    expect(role.url).toBeNull();
    expect(role.skills).toEqual({ required: [], preferred: [] });
    expect(await listLocalSkills()).toEqual([]);
    await expect(getLocalSkill(1)).rejects.toThrow(/Skill not found/);
  });

  it("trims input and requires a title and company", async () => {
    const captured = await captureLocalRole({
      title: "  Staff Engineer ",
      company: " Evergray  ",
      url: "  ",
      description: "  ",
    });
    const role = await getLocalRole(captured.role_id);

    expect(captured.title).toBe("Staff Engineer");
    expect(role.company.name).toBe("Evergray");
    expect(role.url).toBeNull();
    expect(role.description_md).toBe("");
    await expect(
      captureLocalRole({ title: " ", company: "Evergray", url: null, description: "" }),
    ).rejects.toThrow("Role title and company are required.");
  });

  it("updates local role status", async () => {
    const captured = await captureLocalRole({
      title: "Developer Advocate",
      company: "Evergray",
      url: null,
      description: "Documentation",
    });

    const updated = await updateLocalRoleStatus(captured.role_id, "submitted");
    expect(updated.status).toBe("submitted");
  });

  it("keeps generated detail surfaces empty when AI workflows are explicitly unavailable", async () => {
    const captured = await captureLocalRole({
      title: "Staff Engineer",
      company: "Evergray",
      url: null,
      description: "TypeScript\nSystems design",
    });

    const role = await getLocalRole(captured.role_id);
    expect(role.latest_fit_analysis).toBeNull();
    expect(role.interview_stage_timeline).toEqual([]);
    expect(role.application_ops).toBeNull();
  });
});
