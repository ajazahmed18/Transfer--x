import React, { useState, useEffect } from "react";
import {
  History,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileBox,
  Database,
  RefreshCw,
} from "lucide-react";
import { formatBytes } from "../utils/formatters";
import { apiUrl } from "../utils/api";
import { FileIcon } from "./FileIcon";

function formatTransferDate(dateValue) {
  if (!dateValue) return "Recent";
  return new Date(dateValue).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  });
}

export const HistoryModal = ({ isOpen, onClose }) => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadHistory() {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(apiUrl("/api/transfers"));
      if (!res.ok) {
        throw new Error("Could not fetch transfers");
      }
      const data = await res.json();
      setHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      console.log("History load error:", err.message);
      setHistory([]);
      setError("Failed to load transfer history from MongoDB.");
    }

    setLoading(false);
  }

  useEffect(() => {
    if (isOpen) {
      loadHistory();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  async function handleClearHistory() {
    try {
      const res = await fetch(apiUrl("/api/transfers"), { method: "DELETE" });
      if (!res.ok) {
        throw new Error("Clear failed");
      }
      setHistory([]);
      setError("");
    } catch (err) {
      console.log("Clear history error:", err.message);
      setError("Failed to clear transfer history.");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">Transfer History</h3>
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <span>Past transmissions with Transfer X</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <Database className="w-3 h-3" />
                  MongoDB
                </span>
              </p>
            </div>
          </div>

          <button
            id="close-history-btn"
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 px-2 py-1 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {loading && (
          <div className="py-12 text-center text-slate-400 flex flex-col items-center gap-2">
            <RefreshCw className="w-6 h-6 animate-spin text-indigo-500" />
            <p className="text-xs">Loading transfers...</p>
          </div>
        )}

        {!loading && error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        {!loading && !error && history.length === 0 && (
          <div className="py-12 text-center text-slate-400 space-y-2">
            <FileBox className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-sm font-medium text-slate-600">No transfer history yet</p>
            <p className="text-xs">Files you send or receive will appear here</p>
          </div>
        )}

        {!loading && history.length > 0 && (
          <div className="space-y-3">
            <div className="flex justify-between items-center text-xs text-slate-500">
              <span>{history.length} transfers recorded</span>
              <button
                id="clear-history-btn"
                type="button"
                onClick={handleClearHistory}
                className="text-rose-600 hover:text-rose-700 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Clear History
              </button>
            </div>

            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {history.map((item, idx) => (
                <div
                  key={item._id || idx}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                      <FileIcon mimeType={item.fileType || ""} filename={item.fileName} size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate max-w-[200px] sm:max-w-[260px]">
                        {item.fileName}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatBytes(item.fileSize)} · Code {item.code} ·{" "}
                        {formatTransferDate(item.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.direction === "send" ? (
                      <span className="inline-flex items-center gap-1 text-indigo-600 font-medium text-[11px]">
                        <ArrowUpRight className="w-3 h-3" />
                        Sent
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-teal-600 font-medium text-[11px]">
                        <ArrowDownLeft className="w-3 h-3" />
                        Received
                      </span>
                    )}

                    {item.status === "completed" && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" title="Completed" />
                    )}
                    {item.status === "failed" && (
                      <XCircle className="w-4 h-4 text-rose-500" title="Failed" />
                    )}
                    {item.status === "cancelled" && (
                      <AlertTriangle className="w-4 h-4 text-amber-500" title="Cancelled" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
