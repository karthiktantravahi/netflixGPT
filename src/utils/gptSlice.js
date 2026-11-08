import { createSlice } from "@reduxjs/toolkit";

const initialFilters = {
  plotTwist: false,
  decade: "all",
  runtime: "all",
  excludeGenres: [],
};

const gptSlice = createSlice({
  name: "gpt",
  initialState: {
    showGptSearch: false,
    movieResults: null,
    movienames: null,
    recommendations: [],
    selectedMoods: [],
    activeFilters: initialFilters,
    activePrompt: "",
    isLoading: false,
    errorMessage: null,
  },
  reducers: {
    toggleGptSearchView: (state) => {
      state.showGptSearch = !state.showGptSearch;
    },
    setAiLoading: (state, action) => {
      state.isLoading = action.payload;
    },
    setAiError: (state, action) => {
      state.errorMessage = action.payload;
      state.isLoading = false;
    },
    toggleMood: (state, action) => {
      const mood = action.payload;
      if (state.selectedMoods.includes(mood)) {
        state.selectedMoods = state.selectedMoods.filter((m) => m !== mood);
      } else {
        state.selectedMoods.push(mood);
      }
    },
    clearMoods: (state) => {
      state.selectedMoods = [];
    },
    setFilters: (state, action) => {
      state.activeFilters = { ...state.activeFilters, ...action.payload };
    },
    resetFilters: (state) => {
      state.activeFilters = initialFilters;
    },
    addGptMovieResult: (state, action) => {
      const {
        movienames = [],
        movieResults = [],
        recommendations = [],
        query = "",
      } = action.payload;

      state.movienames = movienames;
      state.movieResults = movieResults;
      state.recommendations = recommendations;
      state.activePrompt = query;
      state.isLoading = false;
      state.errorMessage = null;
    },
    clearAiSearch: (state) => {
      state.movienames = null;
      state.movieResults = null;
      state.recommendations = [];
      state.activePrompt = "";
      state.errorMessage = null;
    },
  },
});

export const {
  toggleGptSearchView,
  setAiLoading,
  setAiError,
  toggleMood,
  clearMoods,
  setFilters,
  resetFilters,
  addGptMovieResult,
  clearAiSearch,
} = gptSlice.actions;

export default gptSlice.reducer;
