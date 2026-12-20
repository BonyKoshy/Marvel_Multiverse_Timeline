import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Button,
  EmptyState,
  PageHeader,
  SkeletonCard,
  SkeletonRow,
} from "@/components/ui";

export interface FoundationStubPageProps {
  title: string;
  description: string;
  phaseNote: string;
  icon: ReactNode;
  skeletonMode?: "rows" | "cards";
}

export function FoundationStubPage({
  title,
  description,
  phaseNote,
  icon,
  skeletonMode = "rows",
}: FoundationStubPageProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        meta="Upcoming Phase"
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate("/")}
            rightIcon={<ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />}
          >
            Back to Dashboard
          </Button>
        }
      />

      <EmptyState
        icon={icon}
        title={`${title} scheduled for upcoming phase`}
        description={phaseNote}
      />

      <div aria-hidden="true" className="space-y-3">
        {skeletonMode === "cards" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : (
          <div className="space-y-2.5">
            <SkeletonRow />
            <SkeletonRow />
            <SkeletonRow />
          </div>
        )}
      </div>
    </div>
  );
}
