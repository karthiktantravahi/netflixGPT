import { describe, it, expect } from "vitest";
import { checkValidData } from "../utils/validate";

describe("Authentication Input Validation (checkValidData)", () => {
  it("should pass for valid email and strong password in sign-in mode", () => {
    const error = checkValidData("user@example.com", "Password@123", null, true);
    expect(error).toBeNull();
  });

  it("should fail for invalid email addresses", () => {
    expect(checkValidData("plainaddress", "Password@123", null, true)).toBe(
      "Invalid Email address."
    );
    expect(checkValidData("user@.com", "Password@123", null, true)).toBe(
      "Invalid Email address."
    );
    expect(checkValidData("", "Password@123", null, true)).toBe(
      "Invalid Email address."
    );
  });

  it("should fail for weak passwords", () => {
    // Missing special character
    expect(checkValidData("user@example.com", "Password123", null, true)).toContain(
      "Password must be 8-20 characters"
    );
    // Too short
    expect(checkValidData("user@example.com", "Pass@1", null, true)).toContain(
      "Password must be 8-20 characters"
    );
    // Missing uppercase
    expect(checkValidData("user@example.com", "password@123", null, true)).toContain(
      "Password must be 8-20 characters"
    );
  });

  it("should validate full name during sign up mode", () => {
    // Invalid empty/short name
    expect(
      checkValidData("user@example.com", "Password@123", "", false)
    ).toContain("Please enter a valid full name");

    expect(
      checkValidData("user@example.com", "Password@123", "   ", false)
    ).toContain("Please enter a valid full name");

    // Valid name
    expect(
      checkValidData("user@example.com", "Password@123", "Karthik T", false)
    ).toBeNull();
  });
});
