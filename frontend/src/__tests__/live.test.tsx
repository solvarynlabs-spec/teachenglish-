import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const createLiveSession = vi.fn();
vi.mock("../lib/api", () => ({
  api: {
    livePeople: vi.fn(async () => ({
      scope: "platform",
      people: [
        { id: 7, name: "Mme Haddad", email: "doc@univ.dz", role: "learner" },
        { id: 9, name: "M. Saidi", email: "saidi@univ.dz", role: "instructor" },
      ],
    })),
    createLiveSession: (...args: unknown[]) => createLiveSession(...args),
  },
}));
vi.mock("../state/AppContext", () => ({ useApp: () => ({ user: { role: "admin" } }) }));

import { ScheduleForm } from "../pages/Live";

afterEach(cleanup);

describe("Réunion instantanée", () => {
  it("invites the chosen people with an automatic Jitsi link", async () => {
    createLiveSession.mockResolvedValue({ id: 1 });
    const onCreated = vi.fn();
    render(<ScheduleForm mode="instant" onCreated={onCreated} onCancel={() => undefined} />);

    // « Personnes choisies » is the default for an instant meeting; pick one person from the list.
    fireEvent.click(await screen.findByRole("checkbox", { name: /Mme Haddad/ }));
    expect(screen.getByRole("list", { name: "Personnes invitées" }).textContent).toContain("Mme Haddad");

    fireEvent.click(screen.getByRole("button", { name: /Lancer la réunion/ }));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    const payload = createLiveSession.mock.calls[0][0];
    expect(payload).toMatchObject({ kind: "cours", scope: "invited", invitees: [7], instant: true, meeting_url: "", title: "Cours en ligne" });
  });

  it("asks for at least one person", async () => {
    createLiveSession.mockClear();
    render(<ScheduleForm mode="instant" onCreated={() => undefined} onCancel={() => undefined} />);
    await screen.findByRole("checkbox", { name: /Mme Haddad/ });
    fireEvent.click(screen.getByRole("button", { name: /Lancer la réunion/ }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Choisissez au moins une personne à inviter.");
    expect(createLiveSession).not.toHaveBeenCalled();
  });
});
