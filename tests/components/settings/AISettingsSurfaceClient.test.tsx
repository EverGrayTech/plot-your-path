import { render, screen } from "@testing-library/react";

const surfaceProps = vi.fn();

vi.mock("@evergraytech/ai-config/styles/base.css", () => ({}));
vi.mock("@evergraytech/ai-config/react", () => ({
  AIConfigProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AIConfigSettingsSurface: (props: Record<string, unknown>) => {
    surfaceProps(props);
    return <div>AI settings surface</div>;
  },
}));
vi.mock("../../../src/lib/aiGatewayClient", () => ({
  getAIConfigManagerOptions: () => ({
    hostedGateway: { clientId: "browser-client", gateway: {} },
  }),
}));

import { AISettingsSurfaceClient } from "../../../src/components/settings/AISettingsSurfaceClient";

describe("AISettingsSurfaceClient", () => {
  it("builds manager options after mount and passes this browser's client id", async () => {
    render(<AISettingsSurfaceClient />);

    expect(await screen.findByText("AI settings surface")).toBeInTheDocument();
    expect(surfaceProps).toHaveBeenCalledWith(
      expect.objectContaining({
        setupMessageConfig: { clientIdValue: "browser-client" },
      }),
    );
  });
});
