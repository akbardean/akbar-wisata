"use client";

import { Modal } from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * Pembungkus Modal untuk form (scroll internal bila tinggi).
 * Form per entitas dirender sebagai children.
 */
export function FormModal({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  size?: "md" | "lg" | "xl";
}) {
  const sizes = {
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      className={cn(sizes[size], "max-h-[90vh] overflow-y-auto")}
    >
      {children}
    </Modal>
  );
}
