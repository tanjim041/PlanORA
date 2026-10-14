"use client";

import React, { use } from "react";
import { usePlanoraStore } from "@/store/use-planora-store";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { TaskListView } from "@/components/tasks/task-list-view";
import { EmptyState } from "@/components/ui/empty-state";
import { FolderX } from "lucide-react";
import { useRouter } from "next/navigation";

export default function CustomListPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const listId = resolvedParams.id;
  const { customLists } = usePlanoraStore();
  const router = useRouter();

  const currentList = customLists.find((l) => l.id === listId);

  return (
    <WorkspaceShell activeRouteId={listId}>
      {currentList ? (
        <TaskListView viewId={listId} />
      ) : (
        <div className="mx-auto max-w-lg px-4 py-16">
          <EmptyState
            icon={FolderX}
            title="Custom List Not Found"
            description={`The list "${listId}" does not exist in your local workspace or was removed.`}
            actionLabel="Return to My Day"
            onAction={() => router.push("/my-day")}
          />
        </div>
      )}
    </WorkspaceShell>
  );
}
