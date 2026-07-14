import type { ReactNode } from "react";

import { LegacyPwaRetirement } from "@/components/workspace/legacy-pwa-retirement";
import { WorkspaceChrome } from "@/components/workspace/workspace-chrome";

export default function WorkspaceLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <LegacyPwaRetirement>
      <WorkspaceChrome>{children}</WorkspaceChrome>
    </LegacyPwaRetirement>
  );
}
