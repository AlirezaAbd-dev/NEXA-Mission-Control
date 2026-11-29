import { tr, useUiLocale } from "@/i18n";
import { CardSubtasks } from "./CardSubtasks";
import { CardNotes } from "./CardNotes";
import React from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { CardHeader } from "./CardHeader";
import { CardDescription } from "./CardDescription";
import { CardChecklists } from "./CardChecklists";
import { CardAttachments } from "./CardAttachments";
import { CardDependencies } from "./CardDependencies";
import { CardActivityStream } from "./CardActivityStream";
import { CardComments } from "./CardComments";
import { CardSidebar } from "./CardSidebar";
import { useCard } from "@/hooks/card/useCard";
import { useBoard } from "@/hooks/board/useBoard";
import { useMobileViewport } from "@/hooks/useMobileViewport";
import type { BoardColumn, Card } from "@/types";
import { useUiStore } from "@/stores/ui.store";

const taskSections = [
  { id: "description", label: "Description" },
  { id: "work", label: "Work" },
  { id: "activity", label: "Activity" },
  { id: "properties", label: "Properties" },
] as const;

type TaskSection = typeof taskSections[number]["id"];

export const CardDetailModal: React.FC = () => {
  useUiLocale();
  const activeCardId = useUiStore((s) => s.activeCardId);
  const closeCardModal = useUiStore((s) => s.closeCardModal);
  const { data: card, isError, refetch } = useCard(activeCardId || "");
  const { data: board } = useBoard(card?.project_id || "");
  const isMobile = useMobileViewport("(max-width: 1023px)");

  if (!activeCardId) return null;

  return (
    <Modal
      isOpen
      onClose={closeCardModal}
      size="full"
      mobilePresentation="fullscreen"
      className="w-[96vw] max-w-[1720px] h-[94vh] max-h-[96vh] md:bg-card md:backdrop-blur-none"
      hideHeaderClose={!!card}
      header={card ? <CardHeader key={card.id} card={card} onClose={closeCardModal} hideClose={isMobile} /> : undefined}
      contentClassName="!p-0 flex flex-col !overflow-hidden"
    >
      {card ? <TaskDetailBody key={card.id} card={card} columns={board?.columns} /> : (
        <div className="grid flex-1 place-content-center gap-3 p-6 text-sm text-muted-foreground">
          {isError ? (
            <>
              <p role="alert">{tr("Unable to load task details.")}</p>
              <Button onClick={() => void refetch()} variant="secondary">{tr("Retry")}</Button>
            </>
          ) : <p role="status">{tr("Loading card details...")}</p>}
        </div>
      )}
    </Modal>
  );
};

function TaskDetailBody({ card, columns }: { card: Card; columns?: BoardColumn[] }) {
  const id = React.useId();
  const isMobile = useMobileViewport("(max-width: 1023px)");
  const [section, setSection] = React.useState<TaskSection>("description");
  const [activity, setActivity] = React.useState<"comments" | "history">("comments");
  const content = React.useRef<HTMLDivElement>(null);
  const currentSection = !isMobile && section === "properties" ? "description" : section;
  const showActivity = currentSection === "activity";

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(320px,28%)]">
      <div role="group" aria-label={tr("Task sections")} className="flex shrink-0 items-stretch gap-x-1 overflow-x-auto border-b border-border px-2 sm:px-5">
        {taskSections.map(({ id: value, label }) => (
          <Button
            key={value}
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={currentSection === value}
            aria-controls={id + value}
            data-task-properties={value === "properties" ? "" : undefined}
            onClick={() => {
              if (value === currentSection || (value === "properties" && !isMobile)) return;
              content.current?.scrollTo({ top: 0 });
              setSection(value);
            }}
            className={`min-h-11 rounded-none border-b-2 px-2 text-xs max-lg:flex-1 sm:px-3 sm:text-sm lg:min-h-9 ${value === "properties" ? "lg:hidden" : ""} ${currentSection === value ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}
          >{tr(label)}</Button>
        ))}
      </div>

      <div ref={content} className={`min-h-0 min-w-0 overflow-y-auto overscroll-contain ${currentSection === "properties" ? "hidden" : ""}`}>
        <section id={id + "description"} aria-label={tr("Description")} hidden={currentSection !== "description"} className="px-3 py-4 sm:px-5">
          <CardDescription card={card} />
        </section>
        <section id={id + "work"} aria-label={tr("Work")} hidden={currentSection !== "work"} className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
          <CardSubtasks card={card} />
          <CardChecklists cardId={card.id} projectId={card.project_id} />
          <CardAttachments card={card} projectId={card.project_id} />
          <CardDependencies card={card} />
          <CardNotes card={card} />
        </section>
        <section id={id + "activity"} aria-label={tr("Activity")} hidden={!showActivity} className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
          <div role="group" aria-label={tr("Activity")} className="flex flex-wrap gap-1">
            <Button size="sm" variant={activity === "comments" ? "secondary" : "ghost"} aria-pressed={activity === "comments"} onClick={() => setActivity("comments")}>{tr("Comments")}</Button>
            <Button size="sm" variant={activity === "history" ? "secondary" : "ghost"} aria-pressed={activity === "history"} onClick={() => setActivity("history")}>{tr("Audit History")}</Button>
          </div>
          <div hidden={activity !== "comments"}>
            <CardComments cardId={card.id} projectId={card.project_id} />
          </div>
          {showActivity && activity === "history" && <CardActivityStream cardId={card.id} />}
        </section>
      </div>

      <aside id={id + "properties"} aria-label={tr("Task properties")} className={`min-h-0 min-w-0 overflow-y-auto overscroll-contain p-4 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:border-s lg:border-border lg:bg-muted/20 lg:block ${currentSection === "properties" ? "" : "hidden"}`}>
        <CardSidebar card={card} columns={columns} />
      </aside>
    </div>
  );
}
