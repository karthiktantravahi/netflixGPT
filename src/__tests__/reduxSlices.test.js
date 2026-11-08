import { describe, it, expect } from "vitest";
import userReducer, { addUser, removeUser } from "../utils/userSlice";
import moviesReducer, {
  addNowPlayingMovies,
  addPopularMovies,
  addTrailerVideo,
} from "../utils/moviesSlice";
import gptReducer, {
  toggleGptSearchView,
  addGptMovieResult,
} from "../utils/gptSlice";
import configReducer, { changeLanguage } from "../utils/configslice";

describe("Redux Toolkit Slices", () => {
  describe("userSlice", () => {
    it("should handle initial state", () => {
      expect(userReducer(undefined, { type: "unknown" })).toBeNull();
    });

    it("should handle addUser and removeUser", () => {
      const mockUser = {
        uid: "user-123",
        email: "test@netflix.com",
        displayName: "Netflix Fan",
      };

      const stateWithUser = userReducer(null, addUser(mockUser));
      expect(stateWithUser).toEqual(mockUser);

      const loggedOutState = userReducer(stateWithUser, removeUser());
      expect(loggedOutState).toBeNull();
    });
  });

  describe("moviesSlice", () => {
    it("should handle adding now playing movies", () => {
      const mockMovies = [{ id: 1, title: "Inception" }];
      const state = moviesReducer(undefined, addNowPlayingMovies(mockMovies));
      expect(state.nowPlayingMovies).toEqual(mockMovies);
    });

    it("should handle adding trailer video", () => {
      const mockTrailer = { key: "abc123xyz", type: "Trailer" };
      const state = moviesReducer(undefined, addTrailerVideo(mockTrailer));
      expect(state.trailerVideo).toEqual(mockTrailer);
    });
  });

  describe("gptSlice", () => {
    it("should toggle GPT search view", () => {
      const initialState = {
        showGptSearch: false,
        movieResults: null,
        movienames: null,
      };

      const state1 = gptReducer(initialState, toggleGptSearchView());
      expect(state1.showGptSearch).toBe(true);

      const state2 = gptReducer(state1, toggleGptSearchView());
      expect(state2.showGptSearch).toBe(false);
    });

    it("should store AI movie results and names", () => {
      const payload = {
        movienames: ["Interstellar", "Dunkirk"],
        movieResults: [[{ id: 101 }], [{ id: 102 }]],
      };

      const state = gptReducer(undefined, addGptMovieResult(payload));
      expect(state.movienames).toEqual(payload.movienames);
      expect(state.movieResults).toEqual(payload.movieResults);
    });
  });

  describe("configSlice", () => {
    it("should handle changeLanguage", () => {
      const state = configReducer(undefined, changeLanguage("hindi"));
      expect(state.lang).toBe("hindi");
    });
  });
});
