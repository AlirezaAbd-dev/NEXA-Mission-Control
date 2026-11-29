import { useId, useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";
import { useChangePassword } from "@/hooks/auth/useChangePassword";
import { apiError } from "@/lib/apiError";
import { tr, useUiLocale } from "@/i18n";
import type { ChangePasswordDTO } from "@/lib/api/auth.api";

export function PasswordSettings() {
  useUiLocale();
  const headingId = useId();
  const changePassword = useChangePassword();
  const [errors, setErrors] = useState<Partial<Record<keyof ChangePasswordDTO, string>>>({});
  const [submitError, setSubmitError] = useState("");
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (changePassword.isPending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const current_password = String(data.get("current_password") ?? "");
    const new_password = String(data.get("new_password") ?? "");
    const confirm_password = String(data.get("confirm_password") ?? "");
    const nextErrors: typeof errors = {};
    const length = [...new_password].length;

    if (!current_password) nextErrors.current_password = "Enter your current password.";
    if (length < 6 || length > 128) nextErrors.new_password = "New password must be 6–128 characters.";
    else if (current_password === new_password) nextErrors.new_password = "Choose a password different from your current one.";
    if (!confirm_password) nextErrors.confirm_password = "Confirm your new password.";
    else if (new_password !== confirm_password) nextErrors.confirm_password = "Passwords do not match.";

    setErrors(nextErrors);
    setSubmitError("");
    setSaved(false);
    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      const input = form.elements.namedItem(firstInvalid);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }

    try {
      await changePassword.mutateAsync({ current_password, new_password, confirm_password });
      form.reset();
      setSaved(true);
    } catch (error) {
      const message = apiError(error);
      if (message === tr("Current password is incorrect.")) {
        setErrors({ current_password: "Current password is incorrect." });
        const field = form.elements.namedItem("current_password");
        if (field instanceof HTMLInputElement) requestAnimationFrame(() => field.focus());
      } else {
        setSubmitError(message);
      }
    } finally {
      changePassword.reset();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle id={headingId} className="flex items-center gap-2 text-base">
          <KeyRound size={17} className="text-primary" aria-hidden="true" />{tr("Change password")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form aria-labelledby={headingId} className="max-w-md space-y-4" noValidate onSubmit={handleSubmit}
          onChange={() => { if (saved) setSaved(false); }}>
          <Input name="current_password" label={tr("Current password")} type="password" autoComplete="current-password"
            dir="ltr" required disabled={changePassword.isPending} error={errors.current_password} />
          <Input name="new_password" label={tr("New password")} type="password" autoComplete="new-password"
            dir="ltr" required disabled={changePassword.isPending} error={errors.new_password} />
          <Input name="confirm_password" label={tr("Confirm new password")} type="password" autoComplete="new-password"
            dir="ltr" required disabled={changePassword.isPending} error={errors.confirm_password} />
          {submitError && <p role="alert" className="text-sm text-danger">{submitError}</p>}
          {saved && <p role="status" className="text-sm text-[var(--nexa-status-success-text)]">{tr("Password changed successfully.")}</p>}
          <Button type="submit" isLoading={changePassword.isPending}>{tr("Change password")}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
