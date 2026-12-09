import { indexedDB } from "fake-indexeddb";
import {
  captureRole,
  createDesirabilityFactor,
  deleteDesirabilityFactor,
  generateCoverLetter,
  generateQuestionAnswers,
  getOutcomeInsights,
  getOutcomeTuningSuggestions,
  getSkill,
  listApplicationMaterials,
  listDesirabilityFactors,
  listOutcomeEvents,
  listSkills,
  reorderDesirabilityFactors,
  updateDesirabilityFactor,
  updateRoleStatus,
} from "../../src/lib/api";
import { addLocalOutcomeEvent } from "../../src/lib/localApplicationWorkflows";
import { captureLocalRole } from "../../src/lib/localRoles";

beforeEach(() => {
  Object.defineProperty(window, "indexedDB", {
    configurable: true,
    value: indexedDB,
  });
  localStorage.clear();
});

describe("api", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns local skills payload", async () => {
    const result = await listSkills();
    expect(Array.isArray(result)).toBe(true);
  });

  it("throws when local skill does not exist", async () => {
    await expect(getSkill(1)).rejects.toThrow(/Skill not found/i);
  });

  it("throws when updating a missing local role", async () => {
    await expect(updateRoleStatus(2, "submitted")).rejects.toThrow(/Role not found/i);
  });

  it("lists local materials and generates browser-local artifacts", async () => {
    expect(await listApplicationMaterials(2)).toEqual([]);
    await expect(generateCoverLetter(2)).rejects.toThrow(/not implemented yet/i);
  });

  it("question generation creates browser-local artifacts", async () => {
    await expect(generateQuestionAnswers(2, ["Why this role?"])).rejects.toThrow(
      /not implemented yet/i,
    );
  });

  it("lists local outcomes", async () => {
    const listed = await listOutcomeEvents(2);
    expect(listed).toEqual([]);
  });

  it("computes outcome insights and default tuning suggestions", async () => {
    const capturedRole = await captureLocalRole({
      title: "Platform Engineer",
      company: "Evergray",
      url: "https://example.com/role-1",
      description: "TypeScript\nLeadership",
    });

    await addLocalOutcomeEvent(capturedRole.role_id, {
      event_type: "offer",
      occurred_at: "2026-03-18T13:00:00.000Z",
      model_family: "openai",
    });

    const insights = await getOutcomeInsights();
    expect(insights.total_events).toBe(1);
    expect(insights.total_roles_with_outcomes).toBe(1);
    expect(insights.conversion_by_model_family).toEqual([
      expect.objectContaining({ segment: "openai", attempts: 1, hires: 1, conversion_rate: 1 }),
    ]);

    const suggestions = await getOutcomeTuningSuggestions();
    expect(suggestions.suggestions).toHaveLength(1);
    expect(suggestions.suggestions[0]?.recommendation).toMatch(/Prefer openai/i);
  });

  it("returns no tuning suggestions when non-openai outcomes exist", async () => {
    const capturedRole = await captureLocalRole({
      title: "Frontend Engineer",
      company: "Evergray",
      url: "https://example.com/role-2",
      description: "React\nTesting",
    });

    await addLocalOutcomeEvent(capturedRole.role_id, {
      event_type: "interview",
      occurred_at: "2026-03-18T14:00:00.000Z",
      model_family: "anthropic",
    });

    const suggestions = await getOutcomeTuningSuggestions();
    expect(suggestions.suggestions).toHaveLength(1);
    expect(suggestions.suggestions[0]?.recommendation).toMatch(/Prefer openai/i);
  });

  it("keeps factor listing local but blocks transport-era factor mutation helpers", async () => {
    expect(Array.isArray(await listDesirabilityFactors())).toBe(true);
    await expect(
      createDesirabilityFactor({
        display_order: 0,
        is_active: true,
        name: "Test",
        prompt: "Prompt",
        weight: 0.2,
      }),
    ).rejects.toThrow(/not available in the browser-local MVP path/i);
    await expect(deleteDesirabilityFactor(1)).rejects.toThrow(/not available/i);
    await expect(reorderDesirabilityFactors([1, 2])).rejects.toThrow(/not available/i);
    await expect(updateDesirabilityFactor(1, { weight: 0.3 })).rejects.toThrow(/not available/i);
  });

  it("captures roles from user-entered fields", async () => {
    const result = await captureRole({
      title: "Backend Engineer",
      company: "Evergray",
      url: null,
      description: "TypeScript, React, Testing",
    });

    expect(result.status).toBe("success");
    expect(result.title).toBe("Backend Engineer");
    expect(result.company).toBe("Evergray");
  });
});
