"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";

type Props = {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  submitLabel: string;
  children?: React.ReactNode;
  variant?: React.ComponentProps<typeof Button>["variant"];
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: () => void;
};

/** Form bound to a server action: shows its error inline and a toast on success. */
export function ActionForm({ action, submitLabel, children, variant, className, resetOnSuccess = true, onSuccess }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.success) {
      toast.success(state.success);
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per new state only
  }, [state]);

  return (
    <form
      ref={ref}
      // `action` covers submits before hydration (progressive enhancement, never a GET with the
      // password in the URL). Once hydrated, onSubmit takes over and preventDefault skips React's
      // built-in action, which would otherwise reset inputs even when the action fails.
      action={formAction}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}
      className={className ?? "flex flex-col gap-4"}>
      {children}
      {state?.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? "Memproses..." : submitLabel}
        </Button>
      </div>
    </form>
  );
}
