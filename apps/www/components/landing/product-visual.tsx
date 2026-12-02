import { AssistantMock } from "@/components/landing/home/mocks/assistant-mock";
import { ChangelogMock } from "@/components/landing/home/mocks/changelog-mock";
import { HelpCenterMock } from "@/components/landing/home/mocks/help-center-mock";
import { InboxMock } from "@/components/landing/home/mocks/inbox-mock";
import { RoadmapMock } from "@/components/landing/home/mocks/roadmap-mock";
import { StatusMock } from "@/components/landing/home/mocks/status-mock";
import { ProductShowcase } from "@/components/landing/product-showcase";
import type { Visual } from "@/lib/features";

const visuals: Record<Visual, () => React.ReactNode> = {
  inbox: InboxMock,
  assistant: AssistantMock,
  help: HelpCenterMock,
  roadmap: RoadmapMock,
  status: StatusMock,
  changelog: ChangelogMock,
  projects: ProductShowcase,
};

export function ProductVisual({ visual }: { visual: Visual }) {
  const Component = visuals[visual];
  return <Component />;
}
