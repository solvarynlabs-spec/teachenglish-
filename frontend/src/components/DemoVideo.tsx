import { useEffect, useRef, useState } from "react";
import { DEMO_CAPTIONS } from "../data/demoCaptions";
import { Icon } from "./Icon";

/** Vidéo de démonstration de la plateforme, en fenêtre modale, avec sous-titres FR / EN. */
export function DemoVideoDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      videoRef.current?.play().catch(() => undefined);
    } else if (!open && dialog.open) {
      dialog.close();
    }
    if (!open && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [open]);

  const cue = DEMO_CAPTIONS.find((c) => time >= c.start && time < c.end);

  return (
    <dialog
      ref={dialogRef}
      className="demo-dialog"
      aria-label="Vidéo de démonstration de TeachInEnglish"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="demo-frame">
        <button type="button" className="demo-close" onClick={onClose} aria-label="Fermer la vidéo">
          <Icon name="x" />
        </button>
        <video
          ref={videoRef}
          src="/static/video/demo.mp4"
          poster="/static/video/demo-poster.jpg"
          controls
          playsInline
          preload="metadata"
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        />
        <p className="demo-caption" aria-live="polite">
          {cue && <span>{cue.text}</span>}
        </p>
      </div>
    </dialog>
  );
}
