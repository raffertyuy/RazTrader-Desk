"use client";

import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/ui/feedback";

export default function WorkspaceError({ reset }: Readonly<{ error: Error; reset: () => void }>) {
  return (
    <Feedback
      kind="error"
      title="This workspace could not be opened"
      description="The local request failed. No change was applied."
      action={<Button onClick={reset}>Try again</Button>}
    />
  );
}
