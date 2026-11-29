import { useMutation } from "@tanstack/react-query";
import { authApi } from "@/lib/api/auth.api";

export function useChangePassword() {
  return useMutation({
    mutationFn: authApi.changePassword,
    gcTime: 0,
    meta: { handlesError: true },
  });
}
