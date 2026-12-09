"use client";

import "@evergraytech/ai-config/styles/base.css";

import { AIConfigProvider, AIConfigSettingsSurface } from "@evergraytech/ai-config/react";
import { useEffect, useState } from "react";

import { aiConfigAppDefinition } from "../../lib/aiConfig";
import { getAIConfigManagerOptions } from "../../lib/aiGatewayClient";

type ManagerOptions = ReturnType<typeof getAIConfigManagerOptions>;

export function AISettingsSurfaceClient() {
  // The gateway client id lives in local storage, so options are built after mount;
  // the static export prerenders this page without them.
  const [managerOptions, setManagerOptions] = useState<ManagerOptions | null>(null);

  useEffect(() => {
    setManagerOptions(getAIConfigManagerOptions());
  }, []);

  if (!managerOptions) {
    return <p aria-busy="true">Loading AI settings…</p>;
  }

  return (
    <AIConfigProvider appDefinition={aiConfigAppDefinition} managerOptions={managerOptions}>
      <AIConfigSettingsSurface
        description="Configure AI providers, models, and category-specific overrides through the shared EverGray configuration panel."
        framed
        managerOptions={managerOptions}
        setupMessageConfig={{
          clientIdValue: managerOptions.hostedGateway?.clientId,
        }}
        title="AI Configuration"
      />
    </AIConfigProvider>
  );
}
