import { useMutation, useQuery } from "@tanstack/react-query";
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

export const useSaveProfile = () =>
  useMutation({
    mutationFn: ({ id, body }: { id: number; body: ProfileBody }) =>
      userService.update(id, body),
    // the body may hold a password, which must not stay in the cache
    gcTime: 0,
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
