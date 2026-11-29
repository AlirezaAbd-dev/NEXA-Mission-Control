import { formatNumber } from "@/i18n";
import { tr, useUiLocale } from "@/i18n";
import { useNow } from "@/hooks/useNow";
import React, { useId } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  MessageSquare,
  CheckSquare,
  Hash,
  ThumbsUp,
  Eye,
  FileText,
  GripVertical,
  MoreHorizontal,
} from "lucide-react";
import { Button, Dropdown } from "@/components/ui";
import { PriorityBadge } from "@/components/common/PriorityBadge";
import { LabelBadge } from "@/components/common/LabelBadge";
import { UserAvatar } from "@/components/common/UserAvatar";
import { DueDateBadge } from "@/components/common/DueDateBadge";
import { useUiStore } from "@/stores/ui.store";
import type { Card } from "@/types";

interface CardItemProps {
  card: Card;
  preview?: boolean;
  compact?: boolean;
  boardDragging?: boolean;
  laneId?: string;
  highlighted?: boolean;
  onMove?: () => void;
}

export const CardItem: React.FC<CardItemProps> = ({ card, preview = false, compact = false, boardDragging = false, laneId, highlighted, onMove }) => {
  useUiLocale();
  const titleId = useId();
  const now = useNow();
  const openCardModal = useUiStore((s) => s.openCardModal);

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: preview ? "preview:"+card.id : laneId ? card.id+"::"+laneId : card.id,
    disabled: preview,
    data: {
      type: "card",
      card,
      laneId,
    },
  });

  const { onKeyDown: _keyboardDrag, ...pointerDragListeners } = listeners ?? {};

  const style: React.CSSProperties = {
    transform: preview || boardDragging ? undefined : CSS.Translate.toString(transform),
    transition: preview || boardDragging ? undefined : transition,
    opacity: isDragging ? 0.35 : 1,
  };

  const hasMetadata = card.priority !== "no_priority" || card.due_date || (!compact && (
    card.story_points != null || card.checklist_total > 0 || card.comments_count > 0 ||
    (card.votes_count ?? 0) > 0 || card.is_watched || card.assignees.length > 0
  ));
  const stale = now - new Date(card.updated_at).getTime() > 14 * 86400000;
  const hasCoverColor = card.cover_url && card.cover_url.startsWith("#");
  const hasCoverImage = card.cover_url && !card.cover_url.startsWith("#");

  return (
    <article
      ref={setNodeRef}
      data-card-id={card.id}
      data-drag-preview={preview ? "" : undefined}
      style={style}
      aria-hidden={preview || undefined}
      className={`relative min-w-0 overflow-hidden rounded-xl border border-[var(--nexa-divider)] bg-[var(--nexa-surface-l1)] group focus-within:ring-1 focus-within:ring-primary/60 ${compact ? "transition-colors hover:bg-[var(--nexa-surface-l2)]" : ""} ${highlighted ? "ring-2 ring-primary/60" : ""}`}
    >
      {!preview && <Button type="button" variant="ghost" data-card-surface="" aria-labelledby={titleId} {...pointerDragListeners}
        onClick={() => openCardModal(card.id)}
        className="absolute inset-0 z-10 h-full w-full cursor-grab p-0 hover:bg-transparent! active:cursor-grabbing active:scale-none" />}
      {/* Trello Card Cover */}
      {!compact && hasCoverColor && (
        <div
          className="h-8 w-full border-b border-black/10 transition-transform group-hover:brightness-105"
          style={{ backgroundColor: card.cover_url! }}
        />
      )}

      {!compact && hasCoverImage && (
        <div className="h-28 w-full overflow-hidden border-b border-[var(--nexa-divider)] bg-[var(--nexa-surface-l2)]">
          <img
            src={card.cover_url!}
            alt=""
            draggable={false}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}

      <div className={compact ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1.5 gap-y-1 py-2 ps-2.5 pe-0.5" : "space-y-2 p-3"}>
        {/* Labels & Template Indicator */}
        {!compact && (card.is_template || card.labels.length > 0) && <div className="flex flex-wrap items-center gap-1">
          {card.is_template && (
            <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[var(--nexa-brand-surface)] text-primary flex items-center gap-1">
              <FileText className="w-2.5 h-2.5" />{tr("Template")}</span>
          )}
          {card.labels &&
            card.labels.length > 0 &&
            card.labels.map((lbl) => (
              <LabelBadge key={lbl.id} name={lbl.name} color={lbl.color} />
            ))}
        </div>}

        {!compact && stale && (
          <span className="text-[11px] text-warning">{tr("No updates for 14+ days")}</span>
        )}
        {/* Title */}
        <div className={compact ? "contents" : "flex items-start gap-1"}>
          <h4 id={titleId} dir="auto" className={`min-w-0 wrap-anywhere text-start text-sm font-semibold leading-relaxed ${compact ? "col-start-1 row-start-1 line-clamp-2" : "flex-1 px-1 py-1"}`}>
            {card.title}
          </h4>
          {!preview && <div className={`relative z-20 flex shrink-0 items-center ${compact ? `col-start-2 row-start-1 ${hasMetadata ? "row-span-2" : ""}` : ""}`}>
            <Button type="button" variant="ghost" size="icon" ref={setActivatorNodeRef} {...attributes} {...listeners}
              onClick={() => openCardModal(card.id)}
              className="size-11 touch-none cursor-grab p-1 text-muted-foreground lg:size-8"
              aria-label={tr("Drag task: {title}", { title: card.title })}><GripVertical size={16} aria-hidden="true" /></Button>
            {onMove && <Dropdown ariaLabel={tr("Task actions: {title}", { title: card.title })}
              triggerClassName={compact ? "size-11 justify-center text-muted-foreground hover:bg-muted" : undefined}
              trigger={<MoreHorizontal size={16} aria-hidden="true" />} items={[{ id: "move", label: tr("Move to column"), onClick: onMove }]} />}
          </div>}
        </div>

        {/* Meta badges & assignees */}
        {hasMetadata && <div className={`flex min-w-0 flex-wrap items-center justify-between gap-2 ${compact ? "col-start-1 row-start-2" : "pt-1"}`}>
          <div className="flex items-center gap-1.5 text-muted-foreground text-xs flex-wrap">
            {card.priority !== "no_priority" && <PriorityBadge priority={card.priority} />}

            {/* Story Points */}
            {!compact && card.story_points !== undefined && card.story_points !== null && (
              <span className="flex items-center gap-0.5 text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--nexa-brand-surface)] text-primary font-bold">
                <Hash className="w-3 h-3" />
                {formatNumber(card.story_points)}
              </span>
            )}

            {card.due_date && (
              <DueDateBadge
                dueDate={card.due_date}
                isCompleted={
                  card.checklist_total > 0 &&
                  card.checklist_completed === card.checklist_total
                }
              />
            )}

            {!compact && card.checklist_total > 0 && (
              <span className="flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-[var(--nexa-surface-l2)] text-muted-foreground">
                <CheckSquare className="w-3 h-3 text-primary" />
                {formatNumber(card.checklist_completed)}/{formatNumber(card.checklist_total)}
              </span>
            )}

            {!compact && card.comments_count > 0 && (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <MessageSquare className="w-3 h-3" />
                {formatNumber(card.comments_count)}
              </span>
            )}

            {!compact && (card.votes_count ?? 0) > 0 && (
              <span className="flex items-center gap-1 text-[11px] text-warning font-medium">
                <ThumbsUp className="w-3 h-3 fill-current" />
                {formatNumber(card.votes_count ?? 0)}
              </span>
            )}

            {!compact && card.is_watched && (
              <span
                title={tr("You are watching this card")}
                className="text-primary"
              >
                <Eye className="w-3 h-3" />
              </span>
            )}
          </div>

          {/* Assignees */}
          {!compact && card.assignees && card.assignees.length > 0 && (
            <div className="flex flex-wrap items-center gap-0.5">
              {card.assignees.map((assignee) => (
                <UserAvatar
                  key={assignee.user_id}
                  displayName={assignee.display_name || assignee.username}
                  avatarUrl={assignee.avatar_url}
                  size="xs"
                />
              ))}
            </div>
          )}
        </div>}
      </div>
    </article>
  );
};
