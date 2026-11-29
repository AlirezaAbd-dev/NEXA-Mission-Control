import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { NativeBottomSheet } from "./NativeBottomSheet";
// The canonical responsive dialog/sheet pattern shared by floating controls.
export function responsivePortal(children: ReactNode, container: Element, isMobile: boolean, onClose: () => void, title: string, contentClassName?: string) {
  if (isMobile) {
    return <NativeBottomSheet open onClose={onClose} title={title} contentClassName={contentClassName}><div data-mobile-popup>{children}</div></NativeBottomSheet>;
  }
  return createPortal(
    <div className="relative z-[9999]">
      <div aria-hidden="true" data-popup-backdrop="" className="fixed inset-0" onClick={event => {
        event.stopPropagation();
        onClose();
      }} />
      {children}
    </div>, container,
  );
}
