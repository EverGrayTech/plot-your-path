import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";

import { CaptureRoleForm } from "../../src/components/CaptureRoleForm";
import { setFrontendServicesForTests } from "../../src/lib/services";
import type { FrontendServices } from "../../src/lib/services/types";

function createServices(overrides?: Partial<FrontendServices>): FrontendServices {
  return {
    roles: {
      getRole: vi.fn(),
      listRoles: vi.fn(),
      captureRole: vi.fn(),
      updateRoleStatus: vi.fn(),
      ...overrides?.roles,
    },
    skills: {
      getSkill: vi.fn(),
      listSkills: vi.fn(),
      ...overrides?.skills,
    },
    workflows: {
      createOutcomeEvent: vi.fn(),
      getApplicationOps: vi.fn(),
      getOutcomeInsights: vi.fn(),
      getOutcomeTuningSuggestions: vi.fn(),
      listInterviewStages: vi.fn(),
      listOutcomeEvents: vi.fn(),
      listPipeline: vi.fn(),
      updateInterviewStage: vi.fn(),
      updateNextAction: vi.fn(),
      upsertApplicationOps: vi.fn(),
      ...overrides?.workflows,
    },
    aiGeneration: {
      analyzeRoleFit: vi.fn(),
      generateCoverLetter: vi.fn(),
      generateInterviewPrepPack: vi.fn(),
      generateQuestionAnswers: vi.fn(),
      generateResumeTuning: vi.fn(),
      listApplicationMaterials: vi.fn(),
      listInterviewPrepPacks: vi.fn(),
      listResumeTuning: vi.fn(),
      refreshDesirabilityScore: vi.fn(),
      regenerateInterviewPrepSection: vi.fn(),
      scoreRoleDesirability: vi.fn(),
      syncResumeProfile: vi.fn(),
      updateInterviewPrepPack: vi.fn(),
      ...overrides?.aiGeneration,
    },
    desirabilityFactors: {
      createDesirabilityFactor: vi.fn(),
      deleteDesirabilityFactor: vi.fn(),
      listDesirabilityFactors: vi.fn(),
      reorderDesirabilityFactors: vi.fn(),
      updateDesirabilityFactor: vi.fn(),
      ...overrides?.desirabilityFactors,
    },
    portability: {
      exportDataArchive: vi.fn(),
      getDataPortabilitySummary: vi.fn(),
      importDataArchive: vi.fn(),
      resetDataWorkspace: vi.fn(),
      ...overrides?.portability,
    },
  };
}

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText("Role title"), { target: { value: "Backend Engineer" } });
  fireEvent.change(screen.getByLabelText("Company"), { target: { value: "TechCo" } });
}

describe("CaptureRoleForm", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    setFrontendServicesForTests(null);
  });

  it("requires a title and company before saving", () => {
    setFrontendServicesForTests(createServices());
    render(<CaptureRoleForm />);

    const save = screen.getByRole("button", { name: "Save role" });
    expect(save).toBeDisabled();

    fillRequiredFields();
    expect(save).toBeEnabled();
  });

  it("submits the entered fields and renders success state", async () => {
    const captureRole = vi.fn().mockResolvedValue({
      status: "success",
      role_id: 101,
      company: "TechCo",
      title: "Backend Engineer",
    });
    const onCaptured = vi.fn();
    setFrontendServicesForTests(
      createServices({ roles: { captureRole } as unknown as FrontendServices["roles"] }),
    );

    render(<CaptureRoleForm onCaptured={onCaptured} />);
    fillRequiredFields();
    fireEvent.change(screen.getByLabelText(/Posting URL/i), {
      target: { value: "https://example.com/roles/123" },
    });
    fireEvent.change(screen.getByLabelText(/Role description/i), {
      target: { value: "Build APIs." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save role" }));

    await waitFor(() => {
      expect(captureRole).toHaveBeenCalledWith({
        title: "Backend Engineer",
        company: "TechCo",
        url: "https://example.com/roles/123",
        description: "Build APIs.",
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      /Role captured:.*Backend Engineer.*TechCo/,
    );
    expect(onCaptured).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Capture another role" }));
    expect(screen.getByLabelText("Role title")).toHaveValue("");
  });

  it("sends a null URL when none is entered and does not mention scraping", async () => {
    const captureRole = vi.fn().mockResolvedValue({
      status: "success",
      role_id: 22,
      company: "TechCo",
      title: "Backend Engineer",
    });
    setFrontendServicesForTests(
      createServices({ roles: { captureRole } as unknown as FrontendServices["roles"] }),
    );

    render(<CaptureRoleForm />);
    expect(screen.queryByText(/scrap/i)).not.toBeInTheDocument();
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Save role" }));

    await waitFor(() => {
      expect(captureRole).toHaveBeenCalledWith(expect.objectContaining({ url: null }));
    });
  });

  it("shows the returned error message when saving fails", async () => {
    const captureRole = vi.fn().mockRejectedValue(new Error("Storage unavailable."));
    setFrontendServicesForTests(
      createServices({ roles: { captureRole } as unknown as FrontendServices["roles"] }),
    );

    render(<CaptureRoleForm />);
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Save role" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Storage unavailable.");
    });
  });
});
