import { createSlice } from "@reduxjs/toolkit";

const movieSlice = createSlice({
  name: "movies",
  initialState: {
    nowPlayingMovies: null,
    popularMovies: null,
    popularPage: 1,
    topRatedMovies: null,
    topRatedPage: 1,
    upComingMovies: null,
    upcomingPage: 1,
    trailerVideo: null,
    selectedMovieId: null,
    isFetchingMore: {
      popular: false,
      topRated: false,
      upcoming: false,
    },
  },
  reducers: {
    addNowPlayingMovies: (state, action) => {
      state.nowPlayingMovies = action.payload;
    },
    addPopularMovies: (state, action) => {
      state.popularMovies = action.payload;
      state.popularPage = 1;
    },
    appendPopularMovies: (state, action) => {
      if (!state.popularMovies) {
        state.popularMovies = action.payload;
      } else {
        const existingIds = new Set(state.popularMovies.map((m) => m.id));
        const newUnique = action.payload.filter((m) => !existingIds.has(m.id));
        state.popularMovies.push(...newUnique);
      }
      state.popularPage += 1;
      state.isFetchingMore.popular = false;
    },
    addTopRatedMovies: (state, action) => {
      state.topRatedMovies = action.payload;
      state.topRatedPage = 1;
    },
    appendTopRatedMovies: (state, action) => {
      if (!state.topRatedMovies) {
        state.topRatedMovies = action.payload;
      } else {
        const existingIds = new Set(state.topRatedMovies.map((m) => m.id));
        const newUnique = action.payload.filter((m) => !existingIds.has(m.id));
        state.topRatedMovies.push(...newUnique);
      }
      state.topRatedPage += 1;
      state.isFetchingMore.topRated = false;
    },
    addUpComingMovies: (state, action) => {
      state.upComingMovies = action.payload;
      state.upcomingPage = 1;
    },
    appendUpComingMovies: (state, action) => {
      if (!state.upComingMovies) {
        state.upComingMovies = action.payload;
      } else {
        const existingIds = new Set(state.upComingMovies.map((m) => m.id));
        const newUnique = action.payload.filter((m) => !existingIds.has(m.id));
        state.upComingMovies.push(...newUnique);
      }
      state.upcomingPage += 1;
      state.isFetchingMore.upcoming = false;
    },
    addTrailerVideo: (state, action) => {
      state.trailerVideo = action.payload;
    },
    setSelectedMovieId: (state, action) => {
      state.selectedMovieId = action.payload;
    },
    clearSelectedMovieId: (state) => {
      state.selectedMovieId = null;
    },
    setFetchingMore: (state, action) => {
      const { category, status } = action.payload;
      if (state.isFetchingMore[category] !== undefined) {
        state.isFetchingMore[category] = status;
      }
    },
  },
});

export const {
  addNowPlayingMovies,
  addPopularMovies,
  appendPopularMovies,
  addTopRatedMovies,
  appendTopRatedMovies,
  addUpComingMovies,
  appendUpComingMovies,
  addTrailerVideo,
  setSelectedMovieId,
  clearSelectedMovieId,
  setFetchingMore,
} = movieSlice.actions;

export default movieSlice.reducer;
