import React, { useRef, useState, useEffect } from "react";
import { useSelector } from "react-redux";
import useMovieTrailer from "../hooks/useMovieTrailer";
import { Volume2, VolumeX, Play, Pause, Maximize, Minimize } from "lucide-react";

const BACKDROP_CDN = "https://image.tmdb.org/t/p/original";

const VideoBackground = ({ movieId, backdropPath = null }) => {
  const trailerVideo = useSelector((store) => store.movies?.trailerVideo);
  const containerRef = useRef(null);
  const iframeRef = useRef(null);

  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoLoaded, setVideoLoaded] = useState(false);

  useMovieTrailer(movieId);

  // Send commands to YouTube iframe API
  const sendPlayerCommand = (command, args = []) => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: command,
          args: args,
        }),
        "*"
      );
    }
  };

  const handleToggleMute = () => {
    if (isMuted) {
      sendPlayerCommand("unMute");
      setIsMuted(false);
    } else {
      sendPlayerCommand("mute");
      setIsMuted(true);
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      sendPlayerCommand("pauseVideo");
      setIsPlaying(false);
    } else {
      sendPlayerCommand("playVideo");
      setIsPlaying(true);
    }
  };

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => {
        setIsFullscreen(true);
      }).catch((err) => {
        console.warn("[FULLSCREEN] Request error:", err);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      });
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  const trailerKey = trailerVideo?.key;

  return (
    <div
      ref={containerRef}
      className="relative w-full aspect-video overflow-hidden bg-black select-none group/hero"
    >
      {trailerKey ? (
        <iframe
          ref={iframeRef}
          onLoad={() => setVideoLoaded(true)}
          className="w-full aspect-video scale-125 md:scale-135 pointer-events-none"
          src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&showinfo=0&modestbranding=1&rel=0&loop=1&playlist=${trailerKey}&playsinline=1&iv_load_policy=3&disablekb=1&enablejsapi=1&origin=${window.location.origin}`}
          title="Hero Video Trailer"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        />
      ) : (
        /* Fallback High-Res Backdrop Image */
        <div className="w-full h-full relative">
          {backdropPath ? (
            <img
              src={`${BACKDROP_CDN}${backdropPath}`}
              alt="Movie Backdrop"
              className="w-full h-full object-cover object-center animate-fade-in"
            />
          ) : (
            <div className="w-full h-full bg-neutral-900 flex items-center justify-center text-gray-500">
              <span className="text-sm">Cinematic Experience Loading...</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
        </div>
      )}

      {/* Hero Interactive Video Controls Floating Bar */}
      <div className="absolute bottom-6 md:bottom-28 right-6 md:right-12 z-30 flex items-center gap-2 bg-neutral-900/70 hover:bg-neutral-900/90 backdrop-blur-md p-1.5 rounded-full border border-neutral-700/60 shadow-2xl transition">
        <button
          onClick={handleTogglePlay}
          aria-label={isPlaying ? "Pause trailer playback" : "Resume trailer playback"}
          title={isPlaying ? "Pause" : "Play"}
          className="p-2.5 rounded-full text-white hover:bg-neutral-700/80 transition"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-white" />
          ) : (
            <Play className="w-4 h-4 fill-white" />
          )}
        </button>

        <button
          onClick={handleToggleMute}
          aria-label={isMuted ? "Unmute trailer sound" : "Mute trailer sound"}
          title={isMuted ? "Unmute" : "Mute"}
          className="p-2.5 rounded-full text-white hover:bg-neutral-700/80 transition"
        >
          {isMuted ? (
            <VolumeX className="w-4 h-4 text-gray-300" />
          ) : (
            <Volume2 className="w-4 h-4 text-emerald-400" />
          )}
        </button>

        <button
          onClick={handleToggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          className="p-2.5 rounded-full text-white hover:bg-neutral-700/80 transition"
        >
          {isFullscreen ? (
            <Minimize className="w-4 h-4 text-gray-300" />
          ) : (
            <Maximize className="w-4 h-4 text-gray-300" />
          )}
        </button>
      </div>
    </div>
  );
};

export default VideoBackground;
