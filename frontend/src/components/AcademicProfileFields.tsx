import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useApp } from "../state/AppContext";
import type { LocalProfile, Option, ProfileOptions } from "../types";

let cached: ProfileOptions | null = null;

/** Choices of the academic profile (objectives, formats, levels), loaded once. */
export function useProfileOptions() {
  const [options, setOptions] = useState<ProfileOptions | null>(cached);
  useEffect(() => {
    if (cached) return;
    api.profileOptions().then(
      (o) => {
        cached = o;
        setOptions(o);
      },
      () => undefined
    );
  }, []);
  return options;
}

export const MAX_OBJECTIVES = 4;

/** Reads the academic profile fields of a form built with <AcademicProfileFields />. */
export function readAcademicFields(form: HTMLFormElement): Partial<LocalProfile> {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "").trim();
  return {
    audience: text("audience") || undefined,
    domain: text("domain") || undefined,
    institution: text("institution"),
    faculty: text("faculty"),
    objectives: data.getAll("objectives").map(String),
    learningFormat: text("learning_format") || undefined,
    selfLevel: text("self_level") || undefined,
  };
}

/** Fields of the academic profile (SRS §4.3): category, discipline, institution, objectives, format, level. */
export function AcademicProfileFields({ profile, domainDefault }: { profile: LocalProfile | null; domainDefault?: string | null }) {
  const { catalog } = useApp();
  const options = useProfileOptions();
  const [objectives, setObjectives] = useState<string[]>(profile?.objectives ?? []);

  function toggle(id: string, checked: boolean) {
    setObjectives((list) => (checked ? [...list, id] : list.filter((o) => o !== id)));
  }

  const select = (name: string, label: string, items: Option[], value: string | undefined, required = false) => (
    <label className="field">
      {label}
      <select className="select" name={name} required={required} defaultValue={value ?? ""}>
        {!required && <option value="">—</option>}
        {items.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <div className="field-row">
        {select("audience", "Catégorie", catalog.audiences, profile?.audience ?? "professeur", true)}
        {select("domain", "Discipline", catalog.domains, domainDefault ?? profile?.domain ?? "pedagogie", true)}
      </div>
      <div className="field-row">
        <label className="field">
          Université ou établissement
          <input
            className="input"
            name="institution"
            maxLength={160}
            placeholder="ex. Université d’Alger 1"
            autoComplete="organization"
            defaultValue={profile?.institution ?? ""}
          />
        </label>
        <label className="field">
          Faculté ou département
          <input
            className="input"
            name="faculty"
            maxLength={160}
            placeholder="ex. Département d’informatique"
            defaultValue={profile?.faculty ?? ""}
          />
        </label>
      </div>
      {options && (
        <>
          <fieldset className="field objective-set">
            <legend>
              Objectifs d’apprentissage <small>(jusqu’à {MAX_OBJECTIVES})</small>
            </legend>
            <div className="objective-grid">
              {options.objectives.map((o) => {
                const checked = objectives.includes(o.id);
                return (
                  <label key={o.id} className={`objective-chip${checked ? " is-checked" : ""}`}>
                    <input
                      type="checkbox"
                      name="objectives"
                      value={o.id}
                      checked={checked}
                      disabled={!checked && objectives.length >= MAX_OBJECTIVES}
                      onChange={(e) => toggle(o.id, e.target.checked)}
                    />
                    <span>{o.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="field-row">
            {select("learning_format", "Format préféré", options.formats, profile?.learningFormat)}
            {select("self_level", "Niveau d’anglais actuel (si connu)", options.levels, profile?.selfLevel ?? "unknown")}
          </div>
        </>
      )}
    </>
  );
}
