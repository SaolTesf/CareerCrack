import { useMutation, useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "../../shared/useDebouncedValue";
import { userService, type ProfileBody } from "./api";

export const useProfile = (userId: number | undefined) => {
  const query = useQuery({
    queryKey: ["profile", userId],
    queryFn: () => {
      if (!userId) throw new Error("Your profile could not be identified.");
      return userService.getById(userId);
    },
  });
  return {
    profile: query.data,
    failure: query.error,
    reload: () => void query.refetch(),
  };
};

// Whether an email address is already somebody's, asked a moment after the typing
// stops. Pass null when there is nothing to ask.
export const useEmailCheck = (email: string | null) => {
  const settled = useDebouncedValue(email, 400);
  // no answer for an address that is still being typed
  const current = settled === email ? email : null;
  const query = useQuery({
    queryKey: ["email-check", current],
    queryFn: () => userService.emailExists(current!),
    enabled: current !== null,
  });
  return {
    taken: Boolean(query.data),
    checking: query.isFetching,
    failure: query.error,
  };
};

export const useSaveProfile = () =>
  useMutation({
    mutationFn: ({ id, body }: { id: number; body: ProfileBody }) =>
      userService.update(id, body),
  });

export const useChangePassword = () =>
  useMutation({
    mutationFn: ({
      currentPassword,
      newPassword,
    }: {
      currentPassword: string;
      newPassword: string;
    }) => userService.changePassword(currentPassword, newPassword),
    // what was typed is dropped once it has been answered
    gcTime: 0,
  });

export const useDeleteAccount = () =>
  useMutation({
    mutationFn: (password: string) => userService.remove(password),
    // the password is dropped once it has been answered
    gcTime: 0,
  });
