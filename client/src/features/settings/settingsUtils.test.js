import { describe, expect, it } from "vitest";
import {
  isDeleteConfirmed,
  isEmailUnchanged,
  profileSaveBody,
  validatePasswordChange,
} from "./settingsUtils";

describe("Settings helpers", () => {
  it("validates the shared eight-character signup password rule", () => {
    expect(
      validatePasswordChange({
        currentPassword: "old-password",
        newPassword: "short",
        confirmPassword: "short",
      }),
    ).toHaveProperty("newPassword");
  });

  it("counts the 72 bytes a password may have, not its letters", () => {
    const check = (newPassword) =>
      validatePasswordChange({
        currentPassword: "old-password",
        newPassword,
        confirmPassword: newPassword,
      });
    // 18 emoji of 4 bytes each are exactly 72
    expect(check("😀".repeat(18))).toEqual({});
    expect(check("😀".repeat(19))).toEqual({
      newPassword:
        "Password can be at most 72 characters, or fewer with accents or emoji",
    });
    expect(check("a".repeat(72))).toEqual({});
    expect(check("a".repeat(73)).newPassword).toBeDefined();
  });

  it("requires the confirmation to match", () => {
    expect(
      validatePasswordChange({
        currentPassword: "old-password",
        newPassword: "new-password",
        confirmPassword: "different",
      }),
    ).toHaveProperty("confirmPassword", "Passwords do not match");
  });

  it("rejects a new password equal to the current password", () => {
    expect(
      validatePasswordChange({
        currentPassword: "same-password",
        newPassword: "same-password",
        confirmPassword: "same-password",
      }),
    ).toHaveProperty("newPassword");
  });

  it("accepts a valid distinct password", () => {
    expect(
      validatePasswordChange({
        currentPassword: "old-password",
        newPassword: "new-password",
        confirmPassword: "new-password",
      }),
    ).toEqual({});
  });

  it("compares unchanged email addresses case-insensitively", () => {
    expect(isEmailUnchanged(" Alex@Example.com ", "alex@example.com")).toBe(
      true,
    );
    expect(isEmailUnchanged("other@example.com", "alex@example.com")).toBe(
      false,
    );
  });

  it("requires exact, case-sensitive username confirmation", () => {
    expect(isDeleteConfirmed("Alex", "Alex")).toBe(true);
    expect(isDeleteConfirmed("alex", "Alex")).toBe(false);
    expect(isDeleteConfirmed("Alex ", "Alex")).toBe(false);
  });

  it("builds a profile request body without any password fields", () => {
    expect(
      profileSaveBody({
        firstName: " Alex ",
        lastName: " Smith ",
        email: " alex@example.com ",
        username: "not-sent",
        password: "not-sent",
        hashedPassword: "not-sent",
      }),
    ).toEqual({
      firstName: "Alex",
      lastName: "Smith",
      email: "alex@example.com",
    });
  });
});
