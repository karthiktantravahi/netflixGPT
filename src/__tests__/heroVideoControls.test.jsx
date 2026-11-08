import { describe, it, expect, vi } from "vitest";
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import VideoBackground from "../components/VideoBackground";
import moviesReducer from "../utils/moviesSlice";

// Mock custom hook
vi.mock("../hooks/useMovieTrailer", () => ({
  default: vi.fn(),
}));

describe("Hero Video Controls (<VideoBackground />)", () => {
  it("renders iframe and interactive control buttons when trailer is available", () => {
    const store = configureStore({
      reducer: {
        movies: moviesReducer,
      },
      preloadedState: {
        movies: {
          trailerVideo: { key: "dQw4w9WgXcQ" },
        },
      },
    });

    render(
      <Provider store={store}>
        <VideoBackground movieId={123} backdropPath="/mockBackdrop.jpg" />
      </Provider>
    );

    const iframe = screen.getByTitle("Hero Video Trailer");
    expect(iframe).toBeInTheDocument();
    expect(iframe.src).toContain("dQw4w9WgXcQ");

    // Controls exist
    expect(screen.getByRole("button", { name: /mute trailer/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /pause trailer/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /enter fullscreen/i })).toBeInTheDocument();
  });

  it("toggles mute state and updates aria-label on click", () => {
    const store = configureStore({
      reducer: {
        movies: moviesReducer,
      },
      preloadedState: {
        movies: {
          trailerVideo: { key: "dQw4w9WgXcQ" },
        },
      },
    });

    render(
      <Provider store={store}>
        <VideoBackground movieId={123} backdropPath="/mockBackdrop.jpg" />
      </Provider>
    );

    const muteBtn = screen.getByRole("button", { name: /unmute trailer sound/i });
    expect(muteBtn).toBeInTheDocument();

    fireEvent.click(muteBtn);

    // After click, state changes to unmuted, so button becomes 'Mute trailer sound'
    expect(screen.getByRole("button", { name: /mute trailer sound/i })).toBeInTheDocument();
  });

  it("renders fallback backdrop image when trailer is missing", () => {
    const store = configureStore({
      reducer: {
        movies: moviesReducer,
      },
      preloadedState: {
        movies: {
          trailerVideo: null,
        },
      },
    });

    render(
      <Provider store={store}>
        <VideoBackground movieId={999} backdropPath="/fallbackImage.jpg" />
      </Provider>
    );

    const backdropImg = screen.getByAltText("Movie Backdrop");
    expect(backdropImg).toBeInTheDocument();
    expect(backdropImg.src).toContain("fallbackImage.jpg");
    expect(screen.queryByTitle("Hero Video Trailer")).not.toBeInTheDocument();
  });
});
