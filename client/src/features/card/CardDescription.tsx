import { tr, useUiLocale } from "@/i18n";
import { formatDescriptionHtml } from "@/lib/formatDescription";
import React, { useState } from "react";
import { AlignLeft, Check, Edit3 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import { useCardDescriptionDraft } from "@/hooks/card/useCardDescriptionDraft";
import { useUploadAttachment } from "@/hooks/enterprise/useUploadAttachment";
import { useAuthStore } from "@/stores/auth.store";
import type { Card } from "@/types";

interface CardDescriptionProps {
  card: Card;
}

export function CardDescription({ card }: CardDescriptionProps) {
  const userId = useAuthStore(state => state.user?.id);
  return <CardDescriptionEditor key={userId} card={card} userId={userId} />;
}

function CardDescriptionEditor({ card, userId }: CardDescriptionProps & { userId?: string }) {
  useUiLocale();
  const hasDescription = Boolean(card.description && card.description.trim());
  const autosave = useCardDescriptionDraft(card, userId);
  const [editing, setEditing] = useState(!hasDescription || autosave.draft !== null);
  const isEditing = !hasDescription || editing;
  const uploadAttachment = useUploadAttachment(card.project_id, card.id);

  const formattedHtml = formatDescriptionHtml(autosave.draft ?? card.description ?? "");

  const handleImageUpload = async (file: File): Promise<string> => {
    const attachment = await uploadAttachment.mutateAsync(file);
    return attachment.file_path;
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm font-semibold text-foreground">
        <div className="flex items-center gap-2">
          <AlignLeft className="size-4 text-muted-foreground" aria-hidden="true" />
          <h3>{tr("Description")}</h3>
        </div>
        {isEditing ? (
          <div className="flex items-center gap-1 text-xs font-normal text-muted-foreground">
            <span role="status" className="inline-flex items-center gap-1">
              {autosave.error ? tr("Not saved") : autosave.isPending ? tr("Saving…") : autosave.draft !== null ? tr("Unsaved changes") : (
                <><Check size={13} aria-hidden="true" />{tr("Saved")}</>
              )}
            </span>
            {!!autosave.error && <Button size="sm" variant="ghost" onClick={autosave.retry}>{tr("Retry save")}</Button>}
          </div>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setEditing(true)}
            className="h-7 text-xs text-muted-foreground hover:text-foreground"
          >
            <Edit3 className="w-3.5 h-3.5 me-1" />{tr("Edit")}</Button>
        )}
      </div>

      {isEditing ? (
        <RichTextEditor
          content={formattedHtml}
          onChange={autosave.change}
          onImageUpload={handleImageUpload}
          placeholder={tr("Add rich description, paste or drop images, checklists, code, tables...")}
          minHeight="128px"
          compactOnMobile
        />
      ) : (
        <div
          data-task-description=""
          dir="auto"
          className="tiptap-content min-w-0 overflow-x-auto text-sm leading-relaxed wrap-anywhere text-foreground"
          dangerouslySetInnerHTML={{
            __html: formattedHtml.replace(
              /<p(?: dir=["'](?:auto|ltr|rtl)["'])?>\s*(?:<br\s*\/?>\s*)?<\/p>/gi,
              '<p data-description-spacer aria-hidden="true"></p>',
            ),
          }}
        />
      )}
    </div>
  );
}
