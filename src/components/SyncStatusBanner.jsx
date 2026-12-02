import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { clearSyncError, triggerSyncRetry } from "../utils/userDataSlice";
import { WifiOff, AlertTriangle, RefreshCw, X, CloudUpload } from "lucide-react";

const SyncStatusBanner = () => {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.user);
  const { syncStatus, syncError, hasPendingWrites, isOnline } =
    useSelector((state) => state.userData) || {};

  if (!user?.uid) return null;

  const showOffline = !isOnline || syncStatus === "offline";
  const showError = isOnline && syncStatus === "error" && Boolean(syncError);
  const showPending = isOnline && syncStatus === "syncing" && hasPendingWrites;

  if (!showOffline && !showError && !showPending) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 max-w-md w-[calc(100%-2rem)] sm:w-auto"
    >
      {showOffline ? (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-neutral-900/95 border border-amber-500/50 text-amber-200 text-xs sm:text-sm shadow-2xl backdrop-blur-md">
          <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            You are offline.
            {hasPendingWrites
              ? " Pending changes are saved locally and will sync automatically when online."
              : " Showing cached library data."}
          </span>
        </div>
      ) : showError ? (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-950/95 border border-red-600/70 text-red-100 text-xs sm:text-sm shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{syncError}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => dispatch(triggerSyncRetry())}
              aria-label="Retry cloud sync"
              className="px-2.5 py-1 bg-red-700 hover:bg-red-600 text-white text-xs font-semibold rounded-md transition flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => dispatch(clearSyncError())}
              aria-label="Dismiss sync error"
              className="p-1 text-red-300 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-neutral-900/90 border border-cyan-500/40 text-cyan-200 text-xs shadow-xl backdrop-blur-md">
          <CloudUpload className="w-4 h-4 text-cyan-400 animate-pulse shrink-0" />
          <span>Reconciling pending changes...</span>
        </div>
      )}
    </div>
  );
};

export default SyncStatusBanner;
