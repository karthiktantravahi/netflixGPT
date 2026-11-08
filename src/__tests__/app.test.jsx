import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import App from "../App";

// Mock Firebase Auth listener to prevent real network calls in tests
vi.mock("firebase/auth", async () => {
  const actual = await vi.importActual("firebase/auth");
  return {
    ...actual,
    getAuth: vi.fn(() => ({})),
    onAuthStateChanged: vi.fn((auth, callback) => {
      // Simulate unauthenticated guest state
      callback(null);
      return () => {};
    }),
  };
});

describe("Application Root (<App />)", () => {
  it("renders the Netflix login page by default for unauthenticated users", () => {
    render(<App />);

    // Netflix logo should be present
    const logoImg = screen.getByAltText(/Netflix Logo/i);
    expect(logoImg).toBeInTheDocument();

    // Default form heading is 'Sign In'
    const signInHeading = screen.getByRole("heading", { name: /^Sign In$/i });
    expect(signInHeading).toBeInTheDocument();

    // Sign in button is rendered
    const submitBtn = screen.getByRole("button", { name: /^Sign In$/i });
    expect(submitBtn).toBeInTheDocument();
  });
});
