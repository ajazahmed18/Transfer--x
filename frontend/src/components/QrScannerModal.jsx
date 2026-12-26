import React, { useState, useEffect, useRef } from 'react';
import { X, Camera, Upload, AlertCircle, RefreshCw, FlipHorizontal } from 'lucide-react';
import jsQR from 'jsqr';

// Extract a 6-digit transfer code from a scanned QR link or text
function getCodeFromQrText(text) {
  if (!text) return null;
  const trimmed = text.trim();

  const urlMatch = trimmed.match(/[?&]code=([0-9]{6})/i);
  if (urlMatch) return urlMatch[1];

  const numberMatch = trimmed.match(/\b([0-9]{6})\b/);
  if (numberMatch) return numberMatch[1];

  return null;
}

// Popup modal to scan a QR code using the camera or an uploaded image
export const QrScannerModal = ({ isOpen, onClose, onScanSuccess }) => {
  const [cameraActive, setCameraActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [facingMode, setFacingMode] = useState('environment');
  const [isReadingFile, setIsReadingFile] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);
  const frameRef = useRef(null);

  function stopCamera() {
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }

  function scanFrame() {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });

        const foundCode = getCodeFromQrText(result?.data);
        if (foundCode) {
          stopCamera();
          onScanSuccess(foundCode);
          onClose();
          return;
        }
      }
    }

    frameRef.current = requestAnimationFrame(scanFrame);
  }

  async function startCamera(mode) {
    stopCamera();
    setErrorMsg(null);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not supported on this browser.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
        setCameraActive(true);
        frameRef.current = requestAnimationFrame(scanFrame);
      }
    } catch {
      setErrorMsg('Unable to access camera. Allow camera permission or upload a QR image.');
      setCameraActive(false);
    }
  }

  function handleImageUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsReadingFile(true);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setIsReadingFile(false);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(imageData.data, imageData.width, imageData.height);
        setIsReadingFile(false);

        const foundCode = getCodeFromQrText(result?.data);
        if (foundCode) {
          stopCamera();
          onScanSuccess(foundCode);
          onClose();
        } else if (result?.data) {
          setErrorMsg('QR code found, but it does not contain a 6-digit transfer code.');
        } else {
          setErrorMsg('No QR code found in that image. Try a clearer photo.');
        }
      };
      img.src = event.target?.result;
    };
    reader.readAsDataURL(file);
  }

  useEffect(() => {
    if (isOpen) {
      startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen]);

  if (!isOpen) return null;

  function handleFlipCamera() {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    startCamera(nextMode);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-slate-200 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
              <Camera className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Scan QR Code</h3>
          </div>
          <button
            id="close-qr-scanner-btn"
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Camera box */}
        <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center">
          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
          <canvas ref={canvasRef} className="hidden" />

          {cameraActive && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-48 h-48 border-2 border-teal-400 rounded-2xl" />
            </div>
          )}

          {!cameraActive && (
            <div className="p-4 text-center space-y-2">
              <Camera className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-xs text-slate-300">Starting camera...</p>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{errorMsg}</p>
          </div>
        )}

        {/* Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleFlipCamera}
            className="flex-1 py-2 px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FlipHorizontal className="w-3.5 h-3.5" />
            Flip Camera
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageUpload}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isReadingFile}
            className="flex-1 py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isReadingFile ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            Upload QR
          </button>
        </div>
      </div>
    </div>
  );
};
