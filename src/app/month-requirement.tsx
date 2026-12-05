"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { intlLocales, messages, type Locale } from "@/lib/i18n";
import { adjacentMonth } from "@/lib/planner";
import type { MonthRequirement } from "@/lib/requirements";
import { Duration, Icon } from "./ui";

const hoursText = (minutes: number) => `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, "0")} min` : ""}`;

export default function MonthRequirementCell({ requirement, monthName, locale, onSave }: {
  requirement: MonthRequirement; monthName: string; locale: Locale; onSave: (targetMinutes: number) => boolean;
}) {
  const t = messages[locale];
  const { required, logged, carriedIn, counted, missing, status } = requirement;
  const [editing, setEditing] = useState(false);
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [invalid, setInvalid] = useState<{ hours: boolean; minutes: boolean } | null>(null);
  const [temporary, setTemporary] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const hoursInput = useRef<HTMLInputElement>(null);
  const wasEditing = useRef(false);

  useEffect(() => {
    if (editing) hoursInput.current?.focus();
    else if (wasEditing.current) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  function open() {
    setHours(String(Math.floor(required / 60)));
    setMinutes(String(required % 60));
    setInvalid(null);
    setEditing(true);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const targetMinutes = Number(hours) * 60 + Number(minutes);
    // Mark only the field that needs fixing.
    const wrong = { hours: !/^\d+$/.test(hours) || !Number.isSafeInteger(targetMinutes), minutes: !/^\d+$/.test(minutes) || Number(minutes) > 59 };
    if (wrong.hours || wrong.minutes) { setInvalid(wrong); return; }
    setTemporary(!onSave(targetMinutes));
    setEditing(false);
  }

  const previous = new Intl.DateTimeFormat(intlLocales[locale], { month: "long", timeZone: "UTC" })
    .format(new Date(`${adjacentMonth(requirement.month, -1)}-01T12:00:00Z`));
  const note = [
    carriedIn > 0 && t.includes(hoursText(carriedIn), previous, carriedIn),
    status === "inProgress" && t.toGo(hoursText(missing)),
    status === "short" && t.shortBy(hoursText(missing)),
  ].filter(Boolean).join(" ");
  // The bar fills toward the requirement; hours carried in from the previous month are drawn after your own.
  const scale = required > 0 ? required : Math.max(counted, 1);
  const ownWidth = Math.min(logged, scale) / scale * 100;
  const carriedWidth = Math.min(counted, scale) / scale * 100 - ownWidth;
  const errorId = `required-error-${requirement.month}`;

  return <>
    <div className="month-value">
      <Duration minutes={logged} />
      <span className="requirement-badge" data-status={status}>
        <span className="requirement-count">{Math.floor(counted / 60)}<span className="sr-only"> {t.hoursCounted}, {t.requirementStatus[status]}</span>
          {status === "met" && <Icon name="check" />}{status === "short" && <Icon name="cross" />}</span>
        <button ref={editButton} type="button" className="requirement-edit" aria-expanded={editing} onClick={() => editing ? setEditing(false) : open()}>
          <span className="sr-only">{t.changeRequired} {monthName}: </span><span aria-hidden="true">/ </span>{hoursText(required)}<Icon name="edit" />
        </button>
      </span>
    </div>
    <div className="month-meter requirement-meter" aria-hidden="true">
      <span style={{ "--bar-width": `${ownWidth}%` } as CSSProperties} />
      {carriedWidth > 0 && <span className="meter-carried" style={{ "--bar-width": `${carriedWidth}%` } as CSSProperties} />}
    </div>
    {editing ? <form className="requirement-form" aria-label={`${t.requiredHours}, ${monthName}`} noValidate onSubmit={save}
      onKeyDown={event => { if (event.key === "Escape") { event.preventDefault(); setEditing(false); } }}>
      <span aria-hidden="true">{t.required}</span>
      <span className="requirement-field"><input ref={hoursInput} aria-label={t.hoursLabel} type="number" inputMode="numeric" min="0" step="1" value={hours}
        aria-invalid={invalid?.hours ?? false} aria-describedby={invalid?.hours ? errorId : undefined} onChange={event => { setHours(event.target.value); setInvalid(null); }} /><span aria-hidden="true">h</span></span>
      <span className="requirement-field"><input aria-label={t.minutesLabel} type="number" inputMode="numeric" min="0" max="59" step="1" value={minutes}
        aria-invalid={invalid?.minutes ?? false} aria-describedby={invalid?.minutes ? errorId : undefined} onChange={event => { setMinutes(event.target.value); setInvalid(null); }} /><span aria-hidden="true">min</span></span>
      <button className="primary-button" type="submit">{t.save}</button>
      <button className="text-button" type="button" onClick={() => setEditing(false)}>{t.cancel}</button>
      {invalid && <p id={errorId} className="requirement-error" role="alert">{t.invalidRequired}</p>}
    </form> : note && <p className="requirement-note">{note}</p>}
    {temporary && <p className="requirement-temporary" role="status">{t.requirementTemporary}</p>}
  </>;
}
