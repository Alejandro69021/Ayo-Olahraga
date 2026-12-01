"use client";

import React from "react";
import * as Dialog from "@radix-ui/react-dialog";

interface ResponsiveSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

/**
 * Bottom Sheet responsif berbasis @radix-ui/react-dialog.
 * - Mobile (< sm): muncul dari bawah (bottom sheet) dengan drag handle.
 * - Desktop (>= sm): dialog solid terpusat tanpa glassmorphism berat.
 */
export const ResponsiveSheet: React.FC<ResponsiveSheetProps> = ({
  open,
  onOpenChange,
  title,
  description,
  maxWidthClass = "sm:max-w-md",
  children,
}) => {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-150" />
        <Dialog.Content
          aria-describedby={description ? undefined : undefined}
          className={`fixed inset-x-0 bottom-0 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 z-50 w-full ${maxWidthClass} max-h-[92dvh] bg-[#111113] border-t sm:border border-white/[0.08] rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-bottom-8 sm:data-[state=open]:slide-in-from-bottom-2 sm:data-[state=open]:fade-in-0 duration-200`}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          {description && <Dialog.Description className="sr-only">{description}</Dialog.Description>}
          {/* Mobile sheet drag handle */}
          <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#111113] shrink-0">
            <span className="w-10 h-1 rounded-full bg-zinc-700" aria-hidden="true" />
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
