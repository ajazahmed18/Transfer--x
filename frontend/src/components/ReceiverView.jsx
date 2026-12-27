import React, { useState, useEffect } from 'react';
import {
  Download,
  KeyRound,
  RefreshCw,
  FileCheck,
  AlertCircle,
  QrCode,
  Archive,
  Check,
} from 'lucide-react';
import JSZip from 'jszip';
import { useReceiver } from '../hooks/useReceiver';
import { formatBytes, getFileCategory, formatFileLabel } from '../utils/formatters';
import { FileIcon } from './FileIcon';
import { TransferProgress } from './TransferProgress';
import { QrScannerModal } from './QrScannerModal';
import { OtpInput } from './OtpInput';

// Helper function to download a file in the browser
function triggerBrowserDownload(url, filename) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Screen for entering a 6-digit code, scanning a QR code, and saving received files
export const ReceiverView = ({ initialCode = '' }) => {
  const {
    code,
    status,
    errorMessage,
    fileMeta,
    batchMeta,
    progress,
    downloadUrl,
    receivedFiles,
    isValidating,
    isConnected,
    validateCode,
    joinTransfer,
    cancelTransfer,
    reset,
  } = useReceiver();

  const [inputCode, setInputCode] = useState(initialCode);
  const [validatedMeta, setValidatedMeta] = useState(null);
  const [validationError, setValidationError] = useState(null);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [downloadedIndexes, setDownloadedIndexes] = useState([]);
  const [zipDownloaded, setZipDownloaded] = useState(false);

  // Auto-join if the page URL already has ?code=123456
  useEffect(() => {
    if (initialCode && initialCode.length === 6) {
      setInputCode(initialCode);
      joinTransfer(initialCode);
    }
  }, [initialCode, joinTransfer]);

  // Check if the 6-digit code exists as soon as the user finishes typing
  useEffect(() => {
    const cleanCode = inputCode.replace(/\D/g, '');
    if (cleanCode.length === 6 && status === 'idle') {
      validateCode(cleanCode).then((result) => {
        if (result?.valid && result.fileMeta) {
          setValidatedMeta(result.fileMeta);
          setValidationError(null);
        } else {
          setValidatedMeta(null);
          setValidationError(result?.error || 'Transfer code not found or expired.');
        }
      });
    } else {
      setValidatedMeta(null);
      setValidationError(null);
    }
  }, [inputCode, status, validateCode]);

  function handleSubmit(e) {
    e.preventDefault();
    const cleanCode = inputCode.replace(/\D/g, '');
    if (cleanCode.length === 6) {
      joinTransfer(cleanCode);
    }
  }

  function handleQrScan(scannedCode) {
    setInputCode(scannedCode);
    joinTransfer(scannedCode);
  }

  function handleSaveOne(url, filename, index) {
    triggerBrowserDownload(url, filename);
    if (index !== undefined && !downloadedIndexes.includes(index)) {
      setDownloadedIndexes((prev) => [...prev, index]);
    }
  }

  // Combine multiple received files into one ZIP file and download it
  async function handleDownloadZip() {
    if (receivedFiles.length === 0) return;
    setIsZipping(true);
    try {
      const zip = new JSZip();
      for (const item of receivedFiles) {
        zip.file(item.metadata.name, item.blob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipUrl = URL.createObjectURL(zipBlob);
      triggerBrowserDownload(zipUrl, `transferx-${code || 'files'}.zip`);
      setZipDownloaded(true);
      setTimeout(() => URL.revokeObjectURL(zipUrl), 15000);
    } catch (err) {
      console.error('Failed to create ZIP file:', err);
    } finally {
      setIsZipping(false);
    }
  }

  const fileCategory = fileMeta ? getFileCategory(fileMeta.type, fileMeta.name) : 'other';
  const showProgress =
    status === 'connecting' ||
    status === 'connected' ||
    status === 'transferring' ||
    status === 'failed' ||
    status === 'cancelled';

  const totalReceivedSize = receivedFiles.reduce((sum, item) => sum + item.metadata.size, 0);

  return (
    <div className="w-full max-w-xl mx-auto space-y-5">
      {/* Step 1: Enter 6-digit code */}
      {status === 'idle' && (
        <div
          id="receiver-input-card"
          className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6"
        >
          <div className="text-center space-y-1.5">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center mx-auto">
              <KeyRound className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">Enter 6-Digit Code</h3>
            <p className="text-xs text-slate-500">
              Type the transfer key or scan the sender's QR code
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {!isConnected && (
              <p role="status" className="text-center text-xs text-rose-600">
                Waiting for transfer server. Check that the backend is running and connected to MongoDB.
              </p>
            )}

            <div className="py-2">
              <OtpInput value={inputCode} onChange={setInputCode} disabled={!isConnected} />
            </div>

            {isValidating && (
              <p className="text-xs text-center text-indigo-600 font-medium">
                Checking transfer code...
              </p>
            )}

            {validationError && (
              <div className="flex items-center justify-center gap-1.5 text-xs text-rose-600 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Preview of incoming file once code is valid */}
            {validatedMeta && !validationError && (
              <div
                id="incoming-file-preview"
                className="p-4 bg-indigo-50/70 rounded-xl border border-indigo-200"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-white border border-indigo-100 flex items-center justify-center shrink-0">
                    <FileIcon
                      mimeType={validatedMeta.type || 'application/octet-stream'}
                      filename={validatedMeta.name}
                      size={22}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-semibold text-indigo-950 truncate">
                      {validatedMeta.name}
                    </h4>
                    <p className="text-[11px] text-indigo-700 mt-0.5">
                      {formatBytes(validatedMeta.size)}
                      {validatedMeta.fileCount > 1 && ` · ${validatedMeta.fileCount} files`}
                      {' · Ready for Transfer X'}
                    </p>
                  </div>
                </div>

                {validatedMeta.files && validatedMeta.files.length > 1 && (
                  <div className="mt-3 pt-2.5 border-t border-indigo-200/70 max-h-32 overflow-y-auto space-y-1">
                    {validatedMeta.files.map((file, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] text-slate-600">
                        <span className="truncate pr-2">· {file.name}</span>
                        <span className="shrink-0 text-slate-400">{formatBytes(file.size)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                id="connect-transfer-btn"
                type="submit"
                disabled={inputCode.replace(/\D/g, '').length !== 6 || !isConnected}
                className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Connect & Receive
              </button>

              <button
                id="scan-qr-btn"
                type="button"
                onClick={() => setShowScannerModal(true)}
                className="flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl border border-slate-200 hover:border-indigo-400 bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 text-xs font-semibold transition-colors cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                Scan QR
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Step 2: Live receiving progress */}
      {showProgress && (
        <TransferProgress
          fileName={fileMeta?.name || (batchMeta ? `${batchMeta.totalFiles} files` : 'Incoming files')}
          fileSize={fileMeta?.size || batchMeta?.totalBytes || 0}
          fileType={fileMeta?.type || 'batch'}
          status={status}
          progress={progress}
          direction="receive"
          onCancel={cancelTransfer}
          onReset={reset}
          errorMessage={errorMessage}
        />
      )}

      {/* Step 3: Transfer completed */}
      {status === 'completed' && (
        <div
          id="receiver-completed-card"
          className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs space-y-5"
        >
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center mx-auto mb-3">
              <FileCheck className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">Transfer completed</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              {receivedFiles.length > 1
                ? `All ${receivedFiles.length} files were received via Transfer X. Save them individually or download as a ZIP.`
                : 'Your file is ready. Click below to save it.'}
            </p>
          </div>

          {/* Multiple files received */}
          {receivedFiles.length > 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-indigo-50 rounded-xl border border-indigo-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Archive className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-indigo-950">
                      All {receivedFiles.length} Files Ready
                    </h4>
                    <p className="text-[11px] text-indigo-700">{formatBytes(totalReceivedSize)} total</p>
                  </div>
                </div>

                <button
                  id="download-all-zip-btn"
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={isZipping}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isZipping ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : zipDownloaded ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  {isZipping ? 'Creating ZIP...' : zipDownloaded ? 'ZIP Saved' : 'Download All (.zip)'}
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2">
                {receivedFiles.map((item, idx) => {
                  const isSaved = downloadedIndexes.includes(idx);
                  return (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                          <FileIcon
                            mimeType={item.metadata.type}
                            filename={item.metadata.name}
                            size={18}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate" title={item.metadata.name}>
                            {item.metadata.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {formatBytes(item.metadata.size)} · {formatFileLabel(item.metadata.type, item.metadata.name)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSaveOne(item.downloadUrl, item.metadata.name, idx)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-indigo-400 bg-white text-slate-700 text-xs font-medium transition-colors cursor-pointer shrink-0"
                      >
                        {isSaved ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Download className="w-3.5 h-3.5 text-indigo-600" />
                        )}
                        {isSaved ? 'Saved' : 'Save'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Single file received */}
          {receivedFiles.length <= 1 && fileMeta && downloadUrl && (
            <div className="space-y-4">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <FileIcon mimeType={fileMeta.type} filename={fileMeta.name} size={22} />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-slate-900 truncate" title={fileMeta.name}>
                    {fileMeta.name}
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {formatBytes(fileMeta.size)} · {formatFileLabel(fileMeta.type, fileMeta.name)}
                  </p>
                </div>
              </div>

              {/* Preview only for image, audio, and video files */}
              {fileCategory === 'image' && (
                <div className="p-2 bg-slate-50 rounded-xl flex items-center justify-center overflow-hidden border border-slate-100">
                  <img
                    src={downloadUrl}
                    alt={fileMeta.name}
                    className="max-h-60 object-contain rounded-lg"
                  />
                </div>
              )}

              {fileCategory === 'audio' && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <audio controls src={downloadUrl} className="w-full" />
                </div>
              )}

              {fileCategory === 'video' && (
                <div className="bg-black rounded-xl overflow-hidden flex items-center justify-center">
                  <video controls src={downloadUrl} className="max-h-60 w-full object-contain" />
                </div>
              )}

              <button
                id="download-file-btn"
                type="button"
                onClick={() => handleSaveOne(downloadUrl, fileMeta.name)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save {fileMeta.name}
              </button>
            </div>
          )}

          <button
            id="receive-another-btn"
            type="button"
            onClick={reset}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Receive Another Transfer
          </button>
        </div>
      )}

      <QrScannerModal
        isOpen={showScannerModal}
        onClose={() => setShowScannerModal(false)}
        onScanSuccess={handleQrScan}
      />
    </div>
  );
};
