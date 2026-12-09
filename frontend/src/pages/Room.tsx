import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { RoomPeer, RoomSignal } from "../types";

/**
 * Salle de visioconférence intégrée (WebRTC, maillage : chaque navigateur est relié à chaque autre).
 * L’audio et la vidéo vont directement d’un participant à l’autre ; le serveur ne relaie que la signalisation.
 * Règle anti-collision : c’est toujours la personne arrivée en dernier qui envoie l’offre.
 */

type Remote = { id: number; name: string; stream: MediaStream | null; state: RTCPeerConnectionState | "new" };

const POLL_MS = 1000;

function VideoTile({ stream, name, muted, mirrored, state, cameraOff }: {
  stream: MediaStream | null;
  name: string;
  muted?: boolean;
  mirrored?: boolean;
  state?: Remote["state"];
  cameraOff?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream;
  }, [stream]);
  const connecting = state && state !== "connected";
  return (
    <figure className={`room-tile${mirrored ? " is-self" : ""}`}>
      <video ref={ref} autoPlay playsInline muted={muted} />
      {(cameraOff || !stream) && (
        <span className="room-avatar" aria-hidden="true">
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
      <figcaption>
        {name}
        {connecting && <small>{state === "failed" ? " · connexion impossible" : " · connexion…"}</small>}
      </figcaption>
    </figure>
  );
}

export function RoomPage() {
  const { sessionId } = useParams();
  const id = Number(sessionId);
  const navigate = useNavigate();
  const { user, openAccount } = useApp();

  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [joined, setJoined] = useState(false);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remotes, setRemotes] = useState<Remote[]>([]);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [mediaNote, setMediaNote] = useState("");

  const me = useRef(0);
  const ice = useRef<RTCIceServer[]>([]);
  const peers = useRef(new Map<number, RTCPeerConnection>());
  const names = useRef(new Map<number, string>());
  const localStream = useRef<MediaStream | null>(null);
  const screenTrack = useRef<MediaStreamTrack | null>(null);
  const pendingIce = useRef(new Map<number, RTCIceCandidateInit[]>());
  const active = useRef(false);

  const patchRemote = useCallback((peerId: number, patch: Partial<Remote>) => {
    setRemotes((list) => {
      const found = list.find((r) => r.id === peerId);
      if (!found) return [...list, { id: peerId, name: names.current.get(peerId) ?? "…", stream: null, state: "new", ...patch }];
      return list.map((r) => (r.id === peerId ? { ...r, ...patch } : r));
    });
  }, []);

  const closePeer = useCallback((peerId: number) => {
    peers.current.get(peerId)?.close();
    peers.current.delete(peerId);
    pendingIce.current.delete(peerId);
    setRemotes((list) => list.filter((r) => r.id !== peerId));
  }, []);

  const makePeer = useCallback(
    (peerId: number) => {
      const existing = peers.current.get(peerId);
      if (existing) return existing;
      const pc = new RTCPeerConnection({ iceServers: ice.current });
      peers.current.set(peerId, pc);
      const stream = localStream.current;
      if (stream && stream.getTracks().length) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        if (!stream.getVideoTracks().length) pc.addTransceiver("video", { direction: "recvonly" });
        if (!stream.getAudioTracks().length) pc.addTransceiver("audio", { direction: "recvonly" });
      } else {
        pc.addTransceiver("audio", { direction: "recvonly" });
        pc.addTransceiver("video", { direction: "recvonly" });
      }
      if (screenTrack.current) {
        const sender = pc.getSenders().find((s) => s.track?.kind === "video");
        sender?.replaceTrack(screenTrack.current).catch(() => undefined);
      }
      pc.onicecandidate = (event) => {
        if (event.candidate) api.roomSignal(id, peerId, "ice", event.candidate.toJSON() as Record<string, unknown>).catch(() => undefined);
      };
      pc.ontrack = (event) => patchRemote(peerId, { stream: event.streams[0] ?? new MediaStream([event.track]) });
      pc.onconnectionstatechange = () => patchRemote(peerId, { state: pc.connectionState });
      patchRemote(peerId, { state: "new" });
      return pc;
    },
    [id, patchRemote]
  );

  const call = useCallback(
    async (peerId: number) => {
      const pc = makePeer(peerId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await api.roomSignal(id, peerId, "offer", { sdp: offer.sdp, type: offer.type });
    },
    [id, makePeer]
  );

  const handle = useCallback(
    async (message: RoomSignal) => {
      const peerId = message.from;
      if (message.type === "bye") {
        closePeer(peerId);
        return;
      }
      if (message.type === "offer") {
        // Nouvelle offre (la personne a peut-être rechargé sa page) : on repart d’une connexion neuve.
        if (peers.current.get(peerId)?.remoteDescription) closePeer(peerId);
        const pc = makePeer(peerId);
        await pc.setRemoteDescription(message.data as unknown as RTCSessionDescriptionInit);
        for (const candidate of pendingIce.current.get(peerId) ?? []) await pc.addIceCandidate(candidate).catch(() => undefined);
        pendingIce.current.delete(peerId);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await api.roomSignal(id, peerId, "answer", { sdp: answer.sdp, type: answer.type });
      } else if (message.type === "answer") {
        const pc = peers.current.get(peerId);
        if (pc && pc.signalingState === "have-local-offer") {
          await pc.setRemoteDescription(message.data as unknown as RTCSessionDescriptionInit);
          for (const candidate of pendingIce.current.get(peerId) ?? []) await pc.addIceCandidate(candidate).catch(() => undefined);
          pendingIce.current.delete(peerId);
        }
      } else if (message.type === "ice" && message.data) {
        const pc = peers.current.get(peerId);
        const candidate = message.data as RTCIceCandidateInit;
        if (pc?.remoteDescription) await pc.addIceCandidate(candidate).catch(() => undefined);
        else pendingIce.current.set(peerId, [...(pendingIce.current.get(peerId) ?? []), candidate]);
      }
    },
    [closePeer, id, makePeer]
  );

  const syncPeers = useCallback(
    (list: RoomPeer[]) => {
      const present = new Set(list.map((p) => p.id));
      list.forEach((p) => {
        names.current.set(p.id, p.name);
        if (peers.current.has(p.id)) patchRemote(p.id, { name: p.name });
      });
      [...peers.current.keys()].filter((peerId) => !present.has(peerId)).forEach(closePeer);
    },
    [closePeer, patchRemote]
  );

  const leave = useCallback(
    async (goBack = true) => {
      active.current = false;
      peers.current.forEach((pc, peerId) => {
        api.roomSignal(id, peerId, "bye", null).catch(() => undefined);
        pc.close();
      });
      peers.current.clear();
      localStream.current?.getTracks().forEach((t) => t.stop());
      screenTrack.current?.stop();
      await api.roomLeave(id).catch(() => undefined);
      if (goBack) navigate("/cours-en-ligne");
    },
    [id, navigate]
  );

  // Entrée dans la salle : caméra + micro (ou micro seul, ou rien), puis offre aux personnes déjà présentes.
  const enter = useCallback(async () => {
    setError("");
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { width: { ideal: 640 }, height: { ideal: 360 } } });
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setMediaNote("Caméra indisponible ou refusée : vous participez avec le micro seulement.");
        setCamOn(false);
      } catch {
        setMediaNote("Caméra et micro indisponibles ou refusés : vous voyez et entendez les autres sans être vu(e) ni entendu(e).");
        setCamOn(false);
        setMicOn(false);
      }
    }
    localStream.current = stream;
    setLocal(stream);
    try {
      const room = await api.roomJoin(id);
      me.current = room.me;
      ice.current = room.ice_servers;
      setTitle(room.title);
      active.current = true;
      setJoined(true);
      room.peers.forEach((p) => names.current.set(p.id, p.name));
      for (const peer of room.peers) await call(peer.id).catch(() => patchRemote(peer.id, { state: "failed" }));
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      setLocal(null);
      setError(e instanceof Error ? e.message : "Impossible d’entrer dans la salle.");
    }
  }, [call, id, patchRemote]);

  // Boucle de signalisation
  useEffect(() => {
    if (!joined) return;
    let stopped = false;
    const tick = async () => {
      if (stopped || !active.current) return;
      try {
        const { messages, peers: list } = await api.roomPoll(id);
        syncPeers(list);
        for (const message of messages) await handle(message).catch(() => undefined);
      } catch {
        if (!stopped) setError("Connexion à la salle perdue. Rechargez la page pour revenir.");
        return;
      }
      if (!stopped) window.setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      stopped = true;
    };
  }, [handle, id, joined, syncPeers]);

  // Fermeture de l’onglet : on prévient le serveur.
  useEffect(() => {
    if (!joined) return;
    const bye = () => navigator.sendBeacon?.(`/api/live-sessions/${id}/room/leave`);
    window.addEventListener("pagehide", bye);
    return () => {
      window.removeEventListener("pagehide", bye);
    };
  }, [id, joined]);

  useEffect(() => () => void (active.current && leave(false)), [leave]);

  function toggleMic() {
    const next = !micOn;
    localStream.current?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
  }

  function toggleCam() {
    const next = !camOn;
    localStream.current?.getVideoTracks().forEach((t) => (t.enabled = next));
    setCamOn(next);
  }

  async function toggleShare() {
    const camera = localStream.current?.getVideoTracks()[0] ?? null;
    if (sharing) {
      screenTrack.current?.stop();
      screenTrack.current = null;
      peers.current.forEach((pc) => pc.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(camera));
      setSharing(false);
      setLocal(localStream.current);
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = display.getVideoTracks()[0];
      screenTrack.current = track;
      peers.current.forEach((pc) => pc.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(track));
      track.onended = () => {
        if (screenTrack.current === track) toggleShareOff(camera);
      };
      setSharing(true);
      setLocal(new MediaStream([track, ...(localStream.current?.getAudioTracks() ?? [])]));
    } catch {
      /* partage annulé */
    }
  }

  function toggleShareOff(camera: MediaStreamTrack | null) {
    screenTrack.current = null;
    peers.current.forEach((pc) => pc.getSenders().find((s) => s.track?.kind === "video")?.replaceTrack(camera));
    setSharing(false);
    setLocal(localStream.current);
  }

  if (!user) {
    return (
      <div className="room room-lobby">
        <p>Connectez-vous pour rejoindre la visioconférence.</p>
        <button type="button" className="btn btn-primary" onClick={() => openAccount("login")}>
          Se connecter
        </button>
      </div>
    );
  }

  if (!joined) {
    return (
      <div className="room room-lobby">
        <span className="room-lobby-icon">
          <Icon name="play" />
        </span>
        <h1>Visioconférence</h1>
        <p>
          Votre navigateur va demander l’accès à la <strong>caméra</strong> et au <strong>micro</strong> : cliquez sur «
          Autoriser ». L’image et le son vont directement aux autres participants ; rien n’est enregistré.
        </p>
        <div className="cta-row">
          <button type="button" className="btn btn-primary btn-lg" onClick={enter}>
            <Icon name="mic" className="icon icon-sm" /> Entrer dans la salle
          </button>
          <Link to="/cours-en-ligne" className="btn btn-ghost btn-lg">
            Retour
          </Link>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  const count = remotes.length + 1;
  return (
    <div className="room">
      <header className="room-bar">
        <strong>{title}</strong>
        <span>
          <Icon name="users" className="icon icon-sm" /> {count} participant(s)
        </span>
      </header>
      {mediaNote && <p className="room-note">{mediaNote}</p>}
      {error && (
        <p className="room-note is-error" role="alert">
          {error}
        </p>
      )}
      <div className={`room-grid count-${Math.min(count, 6)}`}>
        <VideoTile stream={local} name={`${user.display_name || "Moi"} (vous)`} muted mirrored={!sharing} cameraOff={!camOn && !sharing} />
        {remotes.map((r) => (
          <VideoTile key={r.id} stream={r.stream} name={r.name} state={r.state} />
        ))}
      </div>
      {remotes.length === 0 && <p className="room-waiting">En attente des autres participants…</p>}
      <nav className="room-controls" aria-label="Commandes de la visioconférence">
        <button type="button" className={micOn ? "" : "is-off"} onClick={toggleMic} disabled={!localStream.current?.getAudioTracks().length} aria-pressed={!micOn}>
          <Icon name={micOn ? "mic" : "volumeOff"} /> <span>{micOn ? "Micro" : "Micro coupé"}</span>
        </button>
        <button type="button" className={camOn ? "" : "is-off"} onClick={toggleCam} disabled={!localStream.current?.getVideoTracks().length} aria-pressed={!camOn}>
          <Icon name={camOn ? "play" : "stop"} /> <span>{camOn ? "Caméra" : "Caméra coupée"}</span>
        </button>
        {"getDisplayMedia" in (navigator.mediaDevices ?? {}) && (
          <button type="button" className={sharing ? "is-on" : ""} onClick={toggleShare} aria-pressed={sharing}>
            <Icon name="presentation" /> <span>{sharing ? "Arrêter le partage" : "Partager l’écran"}</span>
          </button>
        )}
        <button type="button" className="room-leave" onClick={() => leave()}>
          <Icon name="x" /> <span>Quitter</span>
        </button>
      </nav>
    </div>
  );
}
