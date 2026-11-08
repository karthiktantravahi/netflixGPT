import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import App from "../App";

// Mock Firebase Auth listener to simulate unauthenticated guest state
vi.mock("firebase/auth", async () => {
  const actual = await vi.importActual("firebase/auth");
  return {
    ...actual,
    getAuth: vi.fn(() => ({})),
    onAuthStateChanged: vi.fn((auth, callback) => {
      callback(null);
      return () => {};
    }),
  };
});

describe("Application Root (<App />)", () => {
  it("renders the Netflix login page by default for unauthenticated users", async () => {
    render(<App />);

    // Wait for lazy route resolution
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /^Sign In$/i })).toBeInTheDocument();
    });

    const submitBtn = screen.getByRole("button", { name: /^Sign In$/i });
    expect(submitBtn).toBeInTheDocument();

    const emailInput = screen.getByPlaceholderText(/Email address/i);
    expect(emailInput).toBeInTheDocument();
  });
});
