import { Briefcase, Ellipsis, FolderOpen } from "lucide-react";
import { NavLink, useMatch } from "react-router";
import { NotificationBell } from "@/components/common/NotificationBell";
import { Button } from "@/components/ui/Button";
import { tr } from "@/i18n";

const item = "flex min-h-12 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-center text-[11px] leading-snug font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary aria-expanded:bg-primary/10 aria-expanded:text-primary";

export function MobileNavigation({ workspaceId, projectsOpen, moreOpen, onProjects, onMore }: {
  workspaceId?: string;
  projectsOpen: boolean;
  moreOpen: boolean;
  onProjects: () => void;
  onMore: () => void;
}) {
  const inProject = !!useMatch("/p/:projectId/*");
  const inSettings = !!useMatch("/settings/*");
  const inWorkspaceNotes = !!useMatch("/w/:workspaceId/notes");
  const inPersonalNotes = !!useMatch("/notes");

  return (
    <nav aria-label={tr("Mobile navigation")} className="order-last z-30 grid shrink-0 grid-cols-4 gap-1 border-t border-border bg-card px-2 pt-1 pb-[max(.25rem,var(--safe-bottom))] lg:hidden">
      <NavLink end to={workspaceId ? `/w/${workspaceId}/work` : "/"} className={item}>
        <Briefcase size={19} aria-hidden="true" />{tr("My work")}
      </NavLink>
      <Button variant="ghost" className={item} aria-haspopup="dialog" aria-expanded={projectsOpen}
        aria-current={inProject ? "page" : undefined} onClick={onProjects}>
        <FolderOpen size={19} aria-hidden="true" />{tr("Projects")}
      </Button>
      <NotificationBell navigationItemClassName={item} />
      <Button variant="ghost" className={item} aria-haspopup="dialog" aria-expanded={moreOpen}
        aria-current={inSettings || inWorkspaceNotes || inPersonalNotes ? "page" : undefined} onClick={onMore}>
        <Ellipsis size={19} aria-hidden="true" />{tr("More")}
      </Button>
    </nav>
  );
}
