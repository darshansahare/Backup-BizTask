import { useCallback, useEffect, useRef, useState } from 'react';
import { IconClose, IconLock, IconMapPin } from '../icons/NavIcons';

/**
 * Compact Camera & GPS Verification Modal for Employee Check-In (Phase 4.2).
 * - Requests MediaDevices camera and Geolocation ONLY after explicit user clicks.
 * - Stops all camera stream tracks immediately on capture, cancel, or unmount.
 * - Never persists raw photo data or GPS coordinates to localStorage.
 */
export default function EmployeeCheckInModal({
  isOpen,
  employee,
  dateLabel,
  onClose,
  onSubmitCheckIn,
}) {
  if (!isOpen) return null;
  return (
    <EmployeeCheckInModalContent
      employee={employee}
      dateLabel={dateLabel}
      onClose={onClose}
      onSubmitCheckIn={onSubmitCheckIn}
    />
  );
}

function EmployeeCheckInModalContent({
  employee,
  dateLabel,
  onClose,
  onSubmitCheckIn,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const [workMode, setWorkMode] = useState('Present'); // 'Present' | 'WFH'
  const [cameraStatus, setCameraStatus] = useState('idle'); // 'idle' | 'requesting' | 'live' | 'captured' | 'denied' | 'unavailable' | 'error'
  const [cameraError, setCameraError] = useState('');
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState('');

  const [gpsStatus, setGpsStatus] = useState('idle'); // 'idle' | 'requesting' | 'captured' | 'denied' | 'unavailable' | 'error'
  const [gpsError, setGpsError] = useState('');
  const [gpsSummary, setGpsSummary] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        stopCameraStream();
        onCloseRef.current?.();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('keydown', handleEsc);
      stopCameraStream();
    };
  }, [stopCameraStream]);

  useEffect(() => {
    if (cameraStatus === 'live' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraStatus]);

  const handleEnableCamera = async () => {
    setCameraError('');
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setCameraStatus('unavailable');
      setCameraError('Camera access requires a secure context (HTTPS or localhost).');
      return;
    }
    if (!navigator?.mediaDevices?.getUserMedia) {
      setCameraStatus('unavailable');
      setCameraError('Camera API (MediaDevices) is not available in this browser.');
      return;
    }

    setCameraStatus('requesting');
    stopCameraStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraStatus('live');
    } catch (err) {
      stopCameraStream();
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraStatus('denied');
        setCameraError('Camera permission denied. Allow camera access in browser settings to check in.');
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setCameraStatus('unavailable');
        setCameraError('No camera device detected on this device.');
      } else {
        setCameraStatus('error');
        setCameraError(err?.message || 'Unable to start camera preview.');
      }
    }
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const width = video.videoWidth || 480;
    const height = video.videoHeight || 360;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, width, height);
      setCapturedPhotoUrl(canvas.toDataURL('image/jpeg', 0.82));
      setCameraStatus('captured');
    }
    stopCameraStream();
  };

  const handleRetakePhoto = () => {
    setCapturedPhotoUrl('');
    handleEnableCamera();
  };

  const handleCaptureGps = () => {
    setGpsError('');
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setGpsStatus('unavailable');
      setGpsError('Geolocation requires a secure context (HTTPS or localhost).');
      return;
    }
    if (!navigator?.geolocation?.getCurrentPosition) {
      setGpsStatus('unavailable');
      setGpsError('Geolocation API is not supported by this browser.');
      return;
    }

    setGpsStatus('requesting');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const accuracy = Math.round(pos.coords?.accuracy || 0);
        setGpsSummary({
          lat: pos.coords?.latitude,
          lng: pos.coords?.longitude,
          accuracyMeters: accuracy,
          capturedAt: new Date().toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        });
        setGpsStatus('captured');
      },
      (err) => {
        if (err?.code === 1) {
          setGpsStatus('denied');
          setGpsError('Location permission denied. Enable GPS access to verify check-in.');
        } else if (err?.code === 2) {
          setGpsStatus('unavailable');
          setGpsError('Location signal unavailable. Try again from an open area or Wi-Fi.');
        } else if (err?.code === 3) {
          setGpsStatus('error');
          setGpsError('Location request timed out. Please retry.');
        } else {
          setGpsStatus('error');
          setGpsError(err?.message || 'Unable to capture GPS location.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const canConfirm = cameraStatus === 'captured' && gpsStatus === 'captured' && !submitting;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setSubmitError('');
    setSubmitting(true);
    try {
      await onSubmitCheckIn({
        workMode,
        lat: gpsSummary?.lat,
        lng: gpsSummary?.lng,
        accuracyMeters: gpsSummary?.accuracyMeters || 0,
        selfieDataUrl: capturedPhotoUrl,
      });
      stopCameraStream();
    } catch (err) {
      setSubmitError(err?.message || 'Check-in failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Employee check-in verification"
    >
      <div
        onClick={() => {
          stopCameraStream();
          onClose();
        }}
        aria-hidden="true"
        className="fixed inset-0 bg-[#292929]/45"
      />

      <div className="relative z-10 flex max-h-[92vh] w-full max-w-[500px] flex-col rounded-[20px] border border-[#E4E1E0] bg-white overflow-hidden">
        <header className="flex items-start justify-between gap-3 border-b border-[#E4E1E0] px-5 py-4 shrink-0">
          <div>
            <h2 className="text-[17px] font-semibold text-[#292929]">Check-In Verification</h2>
            <p className="mt-0.5 text-[12px] text-[#666662]">
              {employee?.fullName} · {dateLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            aria-label="Close check-in verification"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] cursor-pointer"
          >
            <IconClose className="w-[15px] h-[15px]" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 text-[12px]">
          {/* Work Mode */}
          <div>
            <span className="block font-medium text-[#292929] mb-1.5">
              Work Mode (Photo &amp; GPS required for both)
            </span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'Present', label: 'Office Check-In' },
                { id: 'WFH', label: 'Work From Home (WFH)' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setWorkMode(opt.id)}
                  className={[
                    'h-[36px] rounded-[12px] border text-[12px] font-medium cursor-pointer',
                    workMode === opt.id
                      ? 'border-[#292929] bg-[#292929] text-[#F5D66F]'
                      : 'border-[#E4E1E0] bg-[#F8F8F6] text-[#292929]',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 1. Camera Verification */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#292929]">1. Live Photo Capture *</span>
              <span className="text-[11px] font-medium text-[#52524E]">
                {cameraStatus === 'captured'
                  ? 'Captured (in-memory only)'
                  : cameraStatus === 'live'
                    ? 'Camera active'
                    : cameraStatus === 'requesting'
                      ? 'Requesting permission...'
                      : 'Not captured'}
              </span>
            </div>

            {cameraStatus === 'live' && (
              <div className="overflow-hidden rounded-[12px] border border-[#E4E1E0] bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-[200px] object-cover -scale-x-100"
                />
              </div>
            )}

            {cameraStatus === 'captured' && capturedPhotoUrl && (
              <div className="overflow-hidden rounded-[12px] border border-[#C3DEC9] bg-black">
                <img
                  src={capturedPhotoUrl}
                  alt="Captured check-in snapshot preview"
                  className="w-full max-h-[200px] object-cover"
                />
              </div>
            )}

            {cameraError && (
              <p role="alert" className="rounded-[10px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3 py-2 text-[11px] text-[#8E2A2A]">
                {cameraError}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {(cameraStatus === 'idle' ||
                cameraStatus === 'denied' ||
                cameraStatus === 'unavailable' ||
                cameraStatus === 'error') && (
                <button
                  type="button"
                  onClick={handleEnableCamera}
                  className="h-[34px] rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-white hover:bg-[#3A3A3A] cursor-pointer"
                >
                  Enable Camera
                </button>
              )}
              {cameraStatus === 'live' && (
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="h-[34px] rounded-[24px] bg-[#292929] px-4 text-[12px] font-medium text-[#F5D66F] hover:bg-[#3A3A3A] cursor-pointer"
                >
                  Capture Photo
                </button>
              )}
              {cameraStatus === 'captured' && (
                <button
                  type="button"
                  onClick={handleRetakePhoto}
                  className="h-[34px] rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] cursor-pointer"
                >
                  Retake Photo
                </button>
              )}
            </div>
          </section>

          {/* 2. GPS Verification */}
          <section className="rounded-[14px] border border-[#E4E1E0] bg-[#F8F8F6]/70 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#292929]">2. GPS Location Verification *</span>
              <span className="text-[11px] font-medium text-[#52524E]">
                {gpsStatus === 'captured'
                  ? `Verified (±${gpsSummary?.accuracyMeters || 0}m)`
                  : gpsStatus === 'requesting'
                    ? 'Locating...'
                    : 'Not captured'}
              </span>
            </div>

            {gpsStatus === 'captured' && gpsSummary && (
              <p className="flex items-center gap-1.5 rounded-[10px] border border-[#C3DEC9] bg-[#D7E8DC]/55 px-3 py-2 text-[11px] text-[#1F4A2E]">
                <IconMapPin className="w-[13px] h-[13px] shrink-0" />
                <span>
                  Location verified at {gpsSummary.capturedAt} (accuracy ±{gpsSummary.accuracyMeters}m). Raw coordinates are not persisted in browser storage.
                </span>
              </p>
            )}

            {gpsError && (
              <p role="alert" className="rounded-[10px] border border-[#E9C1C1] bg-[#FBE4E4]/65 px-3 py-2 text-[11px] text-[#8E2A2A]">
                {gpsError}
              </p>
            )}

            <button
              type="button"
              onClick={handleCaptureGps}
              disabled={gpsStatus === 'requesting'}
              className="inline-flex h-[34px] items-center gap-1.5 rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] hover:border-[#292929] disabled:opacity-50 cursor-pointer"
            >
              <IconMapPin className="w-[14px] h-[14px]" />
              <span>{gpsStatus === 'captured' ? 'Refresh GPS Location' : 'Capture GPS Location'}</span>
            </button>
          </section>

          {submitError && (
            <p role="alert" className="rounded-[10px] border border-[#E6B8B8] bg-[#FBE4E4] px-3 py-2 text-[11px] font-medium text-[#8E2A2A]">
              {submitError}
            </p>
          )}

          <p className="flex items-start gap-1.5 text-[11px] text-[#666662]">
            <IconLock className="w-[13px] h-[13px] mt-0.5 shrink-0" />
            <span>
              Your selfie and GPS/network verification are validated by the server. Selfies are automatically deleted after 24 hours.
            </span>
          </p>
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-[#E4E1E0] px-5 py-3.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            className="h-[36px] rounded-[24px] border border-[#E4E1E0] bg-white px-4 text-[12px] font-medium text-[#292929] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
            className="h-[36px] rounded-[24px] bg-[#292929] px-5 text-[12px] font-medium text-white hover:bg-[#3A3A3A] disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
          >
            {submitting ? 'Verifying...' : 'Submit Check-In'}
          </button>
        </footer>
      </div>
    </div>
  );
}
