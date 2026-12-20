import { toast as sonnerToast } from "sonner";

export interface UndoToastOptions {
  message: string;
  description?: string;
  onUndo?: () => void;
  undoLabel?: string;
}

export function showActionToast({
  message,
  description,
  onUndo,
  undoLabel = "Undo",
}: UndoToastOptions) {
  return sonnerToast(message, {
    description,
    action: onUndo
      ? {
          label: undoLabel,
          onClick: onUndo,
        }
      : undefined,
  });
}

export function showErrorToast(message: string, description?: string) {
  return sonnerToast.error(message, {
    description,
  });
}

export const toast = sonnerToast;
