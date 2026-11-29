import { tr, useUiLocale } from "@/i18n";
import { formatDescriptionHtml } from "@/lib/formatDescription";
import React, { useState } from "react";
import { AlignLeft, Check, X, Edit3 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { RichTextEditor } from "@/components/ui/RichTextEditor";
import { useUpdateCard } from "@/hooks/card/useUpdateCard";
import { useUploadAttachment } from "@/hooks/enterprise/useUploadAttachment";
import type { Card } from "@/types";

interface CardDescriptionProps {
  card: Card;
}

export const CardDescription: React.FC<CardDescriptionProps> = ({ card }) => {
  useUiLocale();
  const hasDescription = Boolean(card.description && card.description.trim());
  const [isEditing, setIsEditing] = useState(false);
  const [description, setDescription] = useState(card.description || "");
  const updateCard = useUpdateCard(card.project_id);
  const uploadAttachment = useUploadAttachment(card.project_id, card.id);

  const formattedHtml = formatDescriptionHtml(card.description || "");

  const handleSave = () => {
    updateCard.mutate(
      {
        id: card.id,
        description: description.trim(),
      },
      {
        onSuccess: () => {
          setIsEditing(false);
        },
      },
    );
  };

  const handleCancel = () => {
    setDescription(card.description || "");
    setIsEditing(false);
  };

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
        {!isEditing && hasDescription && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setDescription(card.description || "");
              setIsEditing(true);
            }}
            className="h-7 text-xs text-muted-foreground hover:text-foreground"
          >
            <Edit3 className="w-3.5 h-3.5 me-1" />{tr("Edit")}</Button>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-2">
          <RichTextEditor
            content={formatDescriptionHtml(description)}
            onChange={(val) => setDescription(val)}
            onImageUpload={handleImageUpload}
            placeholder={tr("Add rich description, paste or drop images, checklists, code, tables...")}
            minHeight="128px"
          />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handleSave}
              isLoading={updateCard.isPending}
              className="font-semibold"
            >
              <Check className="w-4 h-4 me-1" />{tr("Save")}</Button>
            <Button size="sm" variant="ghost" onClick={handleCancel}>
              <X className="w-4 h-4 me-1" />{tr("Cancel")}</Button>
          </div>
        </div>
      ) : (
        hasDescription ? (
          <div
            className="tiptap-content min-w-0 max-w-[45rem] overflow-x-auto text-sm leading-relaxed wrap-anywhere text-foreground"
            dangerouslySetInnerHTML={{ __html: formattedHtml }}
          />
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setDescription(card.description || "");
              setIsEditing(true);
            }}
          >
            <Edit3 className="size-4" aria-hidden="true" />{tr("Add description")}
          </Button>
        )
      )}
    </div>
  );
};
