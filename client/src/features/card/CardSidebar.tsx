import { tr, useUiLocale } from "@/i18n";
import { CardEnterpriseFields } from "./CardEnterpriseFields";
import React from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Input } from "@/components/ui/Input";
import { DatePicker } from "@/components/ui/DatePicker";
import { CardTimer } from "./CardTimer";
import { CardCustomFields } from "./CardCustomFields";
import { useUpdateCard } from "@/hooks/card/useUpdateCard";
import { useLabels } from "@/hooks/label/useLabels";
import { useSetCardLabels } from "@/hooks/card/useSetCardLabels";
import { useProjectMembers } from "@/hooks/productivity/useProjectMembers";
import { useSetCardAssignees } from "@/hooks/card/useSetCardAssignees";
import { useProject } from "@/hooks/project/useProject";
import type { Card, BoardColumn } from "@/types";

interface CardSidebarProps {
  card: Card;
  columns?: BoardColumn[];
}

export const CardSidebar: React.FC<CardSidebarProps> = ({
  card,
  columns = [],
}) => {
  useUiLocale();
  const { data: project } = useProject(card.project_id);
  const workspaceId = project?.workspace_id || "";

  const updateCard = useUpdateCard(card.project_id);
  const setCardLabels = useSetCardLabels(card.project_id);
  const setCardAssignees = useSetCardAssignees(card.project_id);

  const { data: workspaceLabels = [] } = useLabels(workspaceId);
  const { data: members = [] } = useProjectMembers(card.project_id);

  const handlePriorityChange = (val: string) => {
    updateCard.mutate({
      id: card.id,
      priority: val,
    });
  };

  const handleColumnChange = (val: string) => {
    updateCard.mutate({
      id: card.id,
      column_id: val,
    });
  };

  const handleEstimatedHoursChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const val = parseFloat(e.target.value);
    updateCard.mutate({
      id: card.id,
      estimated_hours: isNaN(val) ? undefined : val,
    });
  };

  const handleStoryPointsChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    updateCard.mutate({
      id: card.id,
      story_points: isNaN(val) ? null : val,
    });
  };

  const handleToggleTemplate = () => {
    updateCard.mutate({
      id: card.id,
      is_template: !card.is_template,
    });
  };

  const toggleLabel = (labelId: string) => {
    const currentIds = card.labels.map((l) => l.id);
    const newIds = currentIds.includes(labelId)
      ? currentIds.filter((id) => id !== labelId)
      : [...currentIds, labelId];
    setCardLabels.mutate({ cardId: card.id, labelIds: newIds });
  };

  const toggleAssignee = (userId: string) => {
    const currentIds = card.assignees.map((a) => a.user_id);
    const newIds = currentIds.includes(userId)
      ? currentIds.filter((id) => id !== userId)
      : [...currentIds, userId];
    setCardAssignees.mutate({ cardId: card.id, userIds: newIds });
  };

  return (
    <div className="space-y-4">
      <div className={columns.length ? "grid grid-cols-2 gap-2.5" : ""}>
        {columns.length > 0 && (
          <Select
            label={tr("Status")}
            value={card.column_id}
            onChange={handleColumnChange}
            options={columns.map(column => ({ value: column.id, label: column.name }))}
          />
        )}
        <Select label={tr("Priority")} value={card.priority} onChange={handlePriorityChange}>
          <option value="urgent">{tr("Urgent")}</option>
          <option value="high">{tr("High")}</option>
          <option value="medium">{tr("Medium")}</option>
          <option value="low">{tr("Low")}</option>
          <option value="no_priority">{tr("No Priority")}</option>
        </Select>
      </div>

      <div className="grid gap-2.5 min-[360px]:grid-cols-2">
        <DatePicker
          compact
          label={tr("Start date")}
          value={card.start_date?.slice(0, 10) || ""}
          onChange={e => updateCard.mutate({ id: card.id, start_date: e.target.value })}
        />
        <div className="min-w-0" data-shortcut="due">
          <DatePicker
            compact
            label={tr("Due date")}
            value={card.due_date?.slice(0, 10) || ""}
            onChange={e => updateCard.mutate({ id: card.id, due_date: e.target.value })}
          />
        </div>
      </div>

      <div data-shortcut="assignees" role="group" aria-label={tr("Assignees")} className="space-y-1">
        <h3 className="text-sm font-medium">{tr("Assignees")}</h3>
        <div className="flex flex-wrap gap-1">
          {members.map(member => {
            const isAssigned = card.assignees.some(assignee => assignee.user_id === member.user_id);
            return (
              <Button
                key={member.id}
                type="button"
                size="sm"
                variant={isAssigned ? "primary" : "ghost"}
                aria-pressed={isAssigned}
                onClick={() => toggleAssignee(member.user_id)}
                className="h-auto min-h-11 max-w-full rounded-full border border-border px-2.5 py-1 text-xs whitespace-normal wrap-anywhere sm:min-h-8"
              >
                {member.display_name || member.username}
              </Button>
            );
          })}
        </div>
      </div>

      <div data-shortcut="labels" role="group" aria-label={tr("Labels")} className="space-y-1">
        <h3 className="text-sm font-medium">{tr("Labels")}</h3>
        {workspaceLabels.length === 0 && (
          <p className="text-xs text-muted-foreground">{tr("No labels configured.")}</p>
        )}
        <div className="flex flex-wrap gap-1">
          {workspaceLabels.map(label => {
            const hasLabel = card.labels.some(item => item.id === label.id);
            return (
              <Button
                key={label.id}
                type="button"
                size="sm"
                variant="ghost"
                aria-pressed={hasLabel}
                onClick={() => toggleLabel(label.id)}
                className={`h-auto min-h-11 max-w-full gap-1.5 rounded-full border px-2.5 py-1 text-xs whitespace-normal wrap-anywhere sm:min-h-8 ${hasLabel ? "border-primary/60 bg-primary/10 text-primary" : "border-border"}`}
              >
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: label.color }} aria-hidden="true" />
                {label.name}
              </Button>
            );
          })}
        </div>
      </div>

      <CardTimer cardId={card.id} />

      <details className="group/advanced border-t border-border">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg py-2 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          {tr("Workflow & advanced settings")}
          <ChevronDown className="size-4 shrink-0 transition-transform group-open/advanced:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        </summary>
        <div className="space-y-4 pb-2">
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              label={tr("Story points")}
              type="number"
              step="1"
              min="0"
              value={card.story_points ?? ""}
              onChange={handleStoryPointsChange}
              placeholder="e.g. 5"
              inputMode="numeric"
            />
            <Input
              label={tr("Est. Hours")}
              type="number"
              step="0.5"
              min="0"
              value={card.estimated_hours ?? ""}
              onChange={handleEstimatedHoursChange}
              placeholder="e.g. 4.5"
              inputMode="decimal"
            />
          </div>
          <Button
            type="button"
            size="sm"
            variant={card.is_template ? "secondary" : "ghost"}
            aria-pressed={card.is_template}
            onClick={handleToggleTemplate}
            className="h-auto min-h-11 rounded-xl border border-border whitespace-normal text-start sm:min-h-9"
          >
            {tr("Mark as Reusable Template")}
          </Button>
          <CardEnterpriseFields card={card} />
          <CardCustomFields card={card} />
        </div>
      </details>
    </div>
  );
};
