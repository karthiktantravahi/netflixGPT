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
    activeRefinement: "",
    pendingPrompt: null,
    personalizationEnabled: true,
    isPersonalizedResult: false,
    isLoading: false,
    errorMessage: null,
  },
  reducers: {
    toggleGptSearchView: (state) => {
      state.showGptSearch = !state.showGptSearch;
    },
    setGptSearchView: (state, action) => {
      state.showGptSearch = Boolean(action.payload);
    },
    setAiLoading: (state, action) => {
      state.isLoading = action.payload;
      if (action.payload) {
        state.errorMessage = null;
      }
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
    setMoods: (state, action) => {
      state.selectedMoods = Array.isArray(action.payload) ? action.payload : [];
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
    togglePersonalization: (state) => {
      state.personalizationEnabled = !state.personalizationEnabled;
    },
    setPendingPrompt: (state, action) => {
      state.pendingPrompt = action.payload;
    },
    clearPendingPrompt: (state) => {
      state.pendingPrompt = null;
    },
    addGptMovieResult: (state, action) => {
      const {
        movienames = [],
        movieResults = [],
        recommendations = [],
        query = "",
        refinement = "",
        personalized = false,
      } = action.payload;

      state.movienames = movienames;
      state.movieResults = movieResults;
      state.recommendations = recommendations;
      state.activePrompt = query;
      state.activeRefinement = refinement;
      state.isPersonalizedResult = personalized;
      state.isLoading = false;
      state.errorMessage = null;
    },
    clearAiSearch: (state) => {
      state.movienames = null;
      state.movieResults = null;
      state.recommendations = [];
      state.activePrompt = "";
      state.activeRefinement = "";
      state.isPersonalizedResult = false;
      state.errorMessage = null;
    },
  },
});

export const {
  toggleGptSearchView,
  setGptSearchView,
  setAiLoading,
  setAiError,
  toggleMood,
  setMoods,
  clearMoods,
  setFilters,
  resetFilters,
  togglePersonalization,
  setPendingPrompt,
  clearPendingPrompt,
  addGptMovieResult,
  clearAiSearch,
} = gptSlice.actions;

export default gptSlice.reducer;
