"""Salle de visioconférence intégrée (WebRTC) : signalisation entre les navigateurs.

L’audio et la vidéo passent directement d’un navigateur à l’autre (WebRTC, maillage complet : chacun est relié
à chacun, adapté aux petits groupes). Le serveur ne fait que relayer les messages d’établissement de la connexion
(offre, réponse, candidats ICE) : il ne voit ni n’enregistre aucune image ni aucun son.

L’état est gardé en mémoire (un seul processus, comme les autres limites de l’application) : une salle se vide
d’elle-même quand plus personne n’y répond.
"""
from __future__ import annotations

import os
import threading
import time
from dataclasses import dataclass, field

MAX_PARTICIPANTS = 8  # au-delà, le maillage pair-à-pair devient trop lourd pour les connexions modestes
STALE_AFTER = 20.0  # secondes sans nouvelles : la personne a quitté la salle (onglet fermé, réseau coupé)
MAX_QUEUE = 500


@dataclass
class Participant:
    user_id: int
    name: str
    joined_at: float
    last_seen: float
    queue: list[dict] = field(default_factory=list)


class RoomFull(Exception):
    pass


class Rooms:
    def __init__(self) -> None:
        self._rooms: dict[int, dict[int, Participant]] = {}
        self._lock = threading.Lock()

    def _purge(self, room: dict[int, Participant], now: float) -> None:
        for user_id in [uid for uid, p in room.items() if now - p.last_seen > STALE_AFTER]:
            del room[user_id]

    def join(self, session_id: int, user_id: int, name: str) -> list[dict]:
        now = time.monotonic()
        with self._lock:
            room = self._rooms.setdefault(session_id, {})
            self._purge(room, now)
            if user_id not in room and len(room) >= MAX_PARTICIPANTS:
                raise RoomFull
            # Un nouvel onglet remplace l’ancien : les autres oublient l’ancienne connexion.
            room[user_id] = Participant(user_id, name, now, now)
            return self._peers(room, user_id)

    def _peers(self, room: dict[int, Participant], user_id: int) -> list[dict]:
        return [
            {"id": p.user_id, "name": p.name, "joined_at": p.joined_at}
            for p in sorted(room.values(), key=lambda p: p.joined_at)
            if p.user_id != user_id
        ]

    def signal(self, session_id: int, sender: int, target: int, message: dict) -> bool:
        with self._lock:
            room = self._rooms.get(session_id, {})
            if sender not in room or target not in room:
                return False
            queue = room[target].queue
            if len(queue) < MAX_QUEUE:
                queue.append({**message, "from": sender})
            return True

    def poll(self, session_id: int, user_id: int) -> tuple[list[dict], list[dict]] | None:
        """Messages en attente et liste des autres participants ; None si l’on n’est plus dans la salle."""
        now = time.monotonic()
        with self._lock:
            room = self._rooms.get(session_id)
            if not room or user_id not in room:
                return None
            room[user_id].last_seen = now
            self._purge(room, now)
            messages, room[user_id].queue = room[user_id].queue, []
            return messages, self._peers(room, user_id)

    def leave(self, session_id: int, user_id: int) -> None:
        with self._lock:
            room = self._rooms.get(session_id)
            if room:
                room.pop(user_id, None)
                if not room:
                    del self._rooms[session_id]

    def count(self, session_id: int) -> int:
        with self._lock:
            room = self._rooms.get(session_id, {})
            self._purge(room, time.monotonic())
            return len(room)

    def reset(self) -> None:
        with self._lock:
            self._rooms.clear()


ROOMS = Rooms()


def ice_servers() -> list[dict]:
    """Serveurs STUN (publics) et, si configuré, un serveur TURN pour les réseaux qui bloquent le pair-à-pair."""
    servers: list[dict] = [{"urls": ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"]}]
    turn = os.getenv("TIE_TURN_URL")
    if turn:
        servers.append(
            {
                "urls": [u.strip() for u in turn.split(",") if u.strip()],
                "username": os.getenv("TIE_TURN_USERNAME", ""),
                "credential": os.getenv("TIE_TURN_CREDENTIAL", ""),
            }
        )
    return servers
