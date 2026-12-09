"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import * as React from "react";

const HomePopupDialog = DialogPrimitive.Root;
const HomePopupDialogClose = DialogPrimitive.Close;

const HomePopupDialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className = "", ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={`home-popup-overlay ${className}`.trim()}
    {...props}
  />
));
HomePopupDialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const HomePopupDialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className = "", children, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);

  return (
    <DialogPrimitive.Portal>
      <HomePopupDialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={`home-popup-modal ${className}`.trim()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          onOpenAutoFocus?.(event);
          closeButtonRef.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onCloseAutoFocus?.(event);
        }}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          ref={closeButtonRef}
          className="home-popup-modal__close"
          aria-label="Close popup"
        >
          <X className="size-5" strokeWidth={2} />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});
HomePopupDialogContent.displayName = DialogPrimitive.Content.displayName;

const HomePopupDialogHeader = ({
  className = "",
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`home-popup-modal__header ${className}`.trim()} {...props} />
);

const HomePopupDialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className = "", ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={`home-popup-modal__title ${className}`.trim()}
    {...props}
  />
));
HomePopupDialogTitle.displayName = DialogPrimitive.Title.displayName;

export {
  HomePopupDialog,
  HomePopupDialogClose,
  HomePopupDialogContent,
  HomePopupDialogHeader,
  HomePopupDialogTitle,
};
