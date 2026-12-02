"use client";

import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Button, type ButtonSize, type ButtonVariant } from "./button";
import { Modal } from "./modal";

type Result = { ok: true; message?: string } | { ok: false; error: string };

/** Bouton qui demande une confirmation avant d'exécuter une action (suppressions, etc.). */
export function ConfirmButton({
  children,
  title,
  description,
  confirmLabel = "Confirmer",
  onConfirm,
  variant = "ghost",
  confirmVariant = "danger",
  size = "sm",
  icon,
  className,
  disabled,
  ariaLabel,
}: {
  children?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  onConfirm: () => Promise<Result | void>;
  variant?: ButtonVariant;
  confirmVariant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant={variant} size={size} icon={icon} className={className} onClick={() => setOpen(true)} disabled={disabled} aria-label={ariaLabel}>
        {children}
      </Button>
      <Modal
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={title}
        description={description}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Annuler
            </Button>
            <Button
              variant={confirmVariant}
              loading={pending}
              data-autofocus
              onClick={() =>
                start(async () => {
                  const res = await onConfirm();
                  if (res && !res.ok) {
                    toast.error(res.error);
                    return;
                  }
                  if (res && res.ok && res.message) toast.success(res.message);
                  setOpen(false);
                })
              }
            >
              {confirmLabel}
            </Button>
          </>
        }
      />
    </>
  );
}
