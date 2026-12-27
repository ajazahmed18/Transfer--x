import React, { useState, useRef, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  UploadCloud,
  Copy,
  Check,
  QrCode,
  Link as LinkIcon,
  Clock,
  Send,
  Plus,
  Trash2,
  Files,
  X,
} from 'lucide-react';
import { useSender } from '../hooks/useSender';
import { formatBytes } from '../utils/formatters';
import { FileIcon } from './FileIcon';
import { TransferProgress } from './TransferProgress';

// Helper to sum the size of all selected files
function getTotalSize(fileList) {
  let total = 0;
  for (const file of fileList) {
    total += file.size;
  }
  return total;
}

// Helper to build a readable title for 1 file or multiple files
function getTransferTitle(fileList) {
  if (fileList.length === 1) {
    return fileList[0].name;
  }
  const firstTwoNames = fileList.slice(0, 2).map((f) => f.name).join(', ');
  const extra = fileList.length > 2 ? '...' : '';
  return `${fileList.length} files (${firstTwoNames}${extra})`;
}

// Screen for choosing files, creating a 6-digit code, and sending files
export const SenderView = () => {
  const {
    files,
    code,
    expiresAt,
    status,
    errorMessage,
    progress,
    isConnected,
    startSending,
    cancelTransfer,
    reset: hookReset,
  } = useSender();

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showFileList, setShowFileList] = useState(false);
  const [timeLeft, setTimeLeft] = useState('15:00');
  const fileInputRef = useRef(null);

  // Add new files without adding duplicates
  function addFiles(newFiles) {
    const incoming = Array.from(newFiles);
    if (incoming.length === 0) return;

    setSelectedFiles((prev) => {
      const updated = [...prev];
      for (const file of incoming) {
        const alreadyAdded = updated.some(
          (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified
        );
        if (!alreadyAdded) {
          updated.push(file);
        }
      }
      return updated;
    });
  }

  function removeFile(indexToRemove) {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== indexToRemove));
  }

  function clearFiles() {
    setSelectedFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function resetAll() {
    hookReset();
    clearFiles();
  }

  // Countdown timer showing how long the 6-digit code stays valid
  useEffect(() => {
    if (!expiresAt) return;

    const timer = setInterval(() => {
      const msLeft = expiresAt - Date.now();
      if (msLeft <= 0) {
        setTimeLeft('Expired');
        clearInterval(timer);
        return;
      }
      const totalSeconds = Math.floor(msLeft / 1000);
      const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
      const secs = String(totalSeconds % 60).padStart(2, '0');
      setTimeLeft(`${mins}:${secs}`);
    }, 1000);

    return () => clearInterval(timer);
  }, [expiresAt]);

  function handleDragOver(e) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }

  function handleFileInputChange(e) {
    if (e.target.files?.length > 0) {
      addFiles(e.target.files);
    }
    e.target.value = '';
  }

  function copyCode() {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  }

  function copyShareLink() {
    if (!code) return;
    const url = `${window.location.origin}?code=${code}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  const totalSelectedSize = getTotalSize(selectedFiles);
  const activeFiles = files.length > 0 ? files : selectedFiles;
  const activeTotalSize = getTotalSize(activeFiles);
  const shareUrl = code ? `${window.location.origin}?code=${code}` : '';
  const showProgress =
    status === 'connecting' ||
    status === 'connected' ||
    status === 'transferring' ||
    status === 'completed' ||
    status === 'failed' ||
    status === 'cancelled';

  return (
    <div className="w-full max-w-xl mx-auto space-y-5">
      {/* Hidden file picker */}
      <input
        id="sender-file-input"
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Step 1: Select files */}
      {status === 'idle' && (
        <div className="space-y-4">
          <div
            id="sender-dropzone"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
              selectedFiles.length > 0 ? 'p-6 sm:p-7' : 'p-10 sm:p-12'
            } ${
              isDragging
                ? 'border-indigo-600 bg-indigo-50'
                : 'border-slate-200 bg-white hover:border-indigo-400 hover:bg-slate-50'
            }`}
          >
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 border ${
                isDragging
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-indigo-50 text-indigo-600 border-indigo-100'
              }`}
            >
              <UploadCloud className="w-7 h-7" />
            </div>

            <h3 className="text-base font-semibold text-slate-900 mb-1">
              {isDragging
                ? 'Drop to add files'
                : selectedFiles.length > 0
                ? 'Add more files'
                : 'Choose files to send'}
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              Select or drop any number of files · Direct Transfer X
            </p>

            <button
              id="select-file-btn"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {selectedFiles.length > 0 ? 'Browse More Files' : 'Select Files'}
            </button>
          </div>

          {/* Selected files list */}
          {selectedFiles.length > 0 && (
            <div
              id="staged-files-panel"
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="text-xs">
                  <span className="font-semibold text-slate-900">
                    {selectedFiles.length} {selectedFiles.length === 1 ? 'file' : 'files'} selected
                  </span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="text-slate-500">{formatBytes(totalSelectedSize)} total</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={clearFiles}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:bg-rose-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-2">
                {selectedFiles.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        <FileIcon mimeType={file.type} filename={file.name} size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate" title={file.name}>
                          {file.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{formatBytes(file.size)}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Remove file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {!isConnected && (
                <p role="status" className="text-center text-xs text-rose-600">
                  Waiting for transfer server. Check that the backend is running and connected to MongoDB.
                </p>
              )}

              <button
                id="start-send-staged-btn"
                type="button"
                onClick={() => startSending(selectedFiles)}
                disabled={!isConnected}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                Generate Code & Send ({selectedFiles.length}{' '}
                {selectedFiles.length === 1 ? 'file' : 'files'})
              </button>
            </div>
          )}
        </div>
      )}

      {/* Step 2: Waiting for receiver with 6-digit code */}
      {status === 'waiting' && code && (
        <div
          id="sender-waiting-card"
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
        >
          {/* File summary box */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  {activeFiles.length > 1 ? (
                    <Files className="w-5 h-5" />
                  ) : (
                    <FileIcon
                      mimeType={activeFiles[0]?.type || ''}
                      filename={activeFiles[0]?.name || ''}
                      size={20}
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {activeFiles.length === 1
                      ? activeFiles[0].name
                      : `${activeFiles.length} Files Ready to Send`}
                  </p>
                  <p className="text-[11px] text-slate-500">{formatBytes(activeTotalSize)} total</p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {activeFiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowFileList(!showFileList)}
                    className="text-xs font-semibold text-indigo-600 px-2 py-1 rounded-lg hover:bg-indigo-50 cursor-pointer"
                  >
                    {showFileList ? 'Hide' : 'View'} ({activeFiles.length})
                  </button>
                )}
                <button
                  id="change-file-btn"
                  type="button"
                  onClick={resetAll}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900 px-2 py-1 rounded-lg hover:bg-slate-200/70 cursor-pointer"
                >
                  Change
                </button>
              </div>
            </div>

            {showFileList && activeFiles.length > 1 && (
              <div className="mt-3 pt-3 border-t border-slate-200 max-h-36 overflow-y-auto space-y-1.5">
                {activeFiles.map((file, idx) => (
                  <div key={idx} className="flex items-center justify-between text-[11px] text-slate-600">
                    <span className="truncate pr-2">· {file.name}</span>
                    <span className="text-slate-400 shrink-0">{formatBytes(file.size)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 6-digit code display */}
          <div className="text-center py-2 space-y-2.5">
            <div
              id="sender-otp-code-display"
              onClick={copyCode}
              title="Click to copy code"
              className="inline-flex items-center justify-center gap-2 p-3 sm:p-4 rounded-2xl bg-indigo-50 border border-indigo-200 hover:border-indigo-400 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-1.5">
                {code.slice(0, 3).split('').map((digit, idx) => (
                  <span
                    key={idx}
                    className="w-10 h-12 sm:w-12 sm:h-14 rounded-xl bg-white border border-indigo-200 text-indigo-900 font-mono font-bold text-2xl sm:text-3xl flex items-center justify-center"
                  >
                    {digit}
                  </span>
                ))}
              </div>

              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />

              <div className="flex items-center gap-1.5">
                {code.slice(3, 6).split('').map((digit, idx) => (
                  <span
                    key={idx + 3}
                    className="w-10 h-12 sm:w-12 sm:h-14 rounded-xl bg-white border border-indigo-200 text-indigo-900 font-mono font-bold text-2xl sm:text-3xl flex items-center justify-center"
                  >
                    {digit}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-500" />
                Expires in {timeLeft}
              </span>
              <span>·</span>
              <button
                type="button"
                onClick={copyCode}
                className="text-indigo-600 hover:underline font-semibold cursor-pointer"
              >
                {copiedCode ? 'Copied!' : 'Click code to copy'}
              </button>
            </div>
          </div>

          {/* Share buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              id="copy-code-btn"
              type="button"
              onClick={copyCode}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:border-indigo-400 bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 font-semibold text-xs transition-colors cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>

            <button
              id="copy-link-btn"
              type="button"
              onClick={copyShareLink}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:border-indigo-400 bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 font-semibold text-xs transition-colors cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <LinkIcon className="w-3.5 h-3.5" />}
              {copiedLink ? 'Copied' : 'Share Link'}
            </button>

            <button
              id="show-qr-btn"
              type="button"
              onClick={() => setShowQrModal(true)}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-slate-200 hover:border-indigo-400 bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 font-semibold text-xs transition-colors cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              Show QR
            </button>
          </div>

          <div className="pt-1 text-center">
            <button
              id="cancel-waiting-btn"
              type="button"
              onClick={resetAll}
              className="text-xs font-medium text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
            >
              Cancel transfer room
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Sending progress or done */}
      {showProgress && (
        <TransferProgress
          fileName={getTransferTitle(activeFiles)}
          fileSize={activeTotalSize}
          fileType={activeFiles.length === 1 ? activeFiles[0].type : 'batch'}
          status={status}
          progress={progress}
          direction="send"
          onCancel={cancelTransfer}
          onReset={resetAll}
          errorMessage={errorMessage}
        />
      )}

      {/* QR Code popup modal */}
      {showQrModal && code && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 text-center space-y-4 shadow-xl border border-slate-200">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-indigo-600" />
                Scan to Receive
              </h3>
              <button
                id="close-qr-modal-btn"
                type="button"
                onClick={() => setShowQrModal(false)}
                className="text-slate-400 hover:text-slate-600 px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 bg-white rounded-xl flex items-center justify-center border border-slate-200">
              <QRCodeSVG value={shareUrl} size={200} level="M" includeMargin />
            </div>

            <div className="text-xs text-slate-500">
              <p className="font-mono text-2xl font-bold text-indigo-600 tracking-widest mb-1">
                {code}
              </p>
              <p>Scan with the receiver's QR scanner to connect instantly.</p>
            </div>

            <button
              id="done-qr-btn"
              type="button"
              onClick={() => setShowQrModal(false)}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
