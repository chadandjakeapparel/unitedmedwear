"use client";

import { logoPlacements, orderLogos } from "@/content/order";
import { threadColors } from "@/content/site";
import type { OrderDetails } from "./order-export";

type FieldProps = {
  details: OrderDetails;
  setDetail: <K extends keyof OrderDetails>(key: K, value: OrderDetails[K]) => void;
};

export function ProgramDetailsFields({ details, setDetail }: FieldProps) {
  return (
    <>
    <div className="form-row">
      <label className="field">
        <span className="mono">Organization</span>
        <input
          autoComplete="organization"
          onChange={(e) => setDetail("organization", e.target.value)}
          placeholder="e.g. Florida Atlantic University"
          value={details.organization}
        />
      </label>
      <label className="field">
        <span className="mono">Department / program</span>
        <input
          onChange={(e) => setDetail("department", e.target.value)}
          placeholder="e.g. General Surgery Residency"
          value={details.department}
        />
      </label>
    </div>
    <div className="form-row">
      <label className="field">
        <span className="mono">Your name</span>
        <input
          autoComplete="name"
          onChange={(e) => setDetail("contactName", e.target.value)}
          value={details.contactName}
        />
      </label>
      <label className="field">
        <span className="mono">Work email</span>
        <input
          autoComplete="email"
          onChange={(e) => setDetail("contactEmail", e.target.value)}
          type="email"
          value={details.contactEmail}
        />
      </label>
    </div>
    <div className="form-row form-row-3">
      <label className="field">
        <span className="mono">Phone (optional)</span>
        <input
          autoComplete="tel"
          onChange={(e) => setDetail("contactPhone", e.target.value)}
          type="tel"
          value={details.contactPhone}
        />
      </label>
      <label className="field">
        <span className="mono">PO / tag number</span>
        <input
          onChange={(e) => setDetail("tag", e.target.value)}
          placeholder="Applies to every row"
          value={details.tag}
        />
      </label>
      <label className="field">
        <span className="mono">Needed by</span>
        <input
          onChange={(e) => setDetail("neededBy", e.target.value)}
          type="date"
          value={details.neededBy}
        />
      </label>
    </div>
    </>
  );
}

export function LogoFields({ details, setDetail }: FieldProps) {
  const logo = orderLogos.find((l) => l.id === details.logoId) ?? orderLogos[0];
  const thread = threadColors.find((t) => t.name === details.thread) ?? threadColors[0];

  function chooseLogo(id: string) {
    const next = orderLogos.find((l) => l.id === id) ?? orderLogos[0];
    setDetail("logoId", next.id);
    setDetail("logoName", next.name);
  }

  return (
    <>
    <div className="logo-grid" role="radiogroup" aria-label="Logo">
      {orderLogos.map((option) => (
        <label
          className={`logo-option${option.id === logo.id ? " is-selected" : ""}`}
          key={option.id}
        >
          <input
            checked={option.id === logo.id}
            className="visually-hidden"
            name="logo"
            onChange={() => chooseLogo(option.id)}
            type="radio"
            value={option.id}
          />
          {/* eslint-disable-next-line @next/next/no-img-element -- small static SVGs */}
          <img alt="" src={option.src} />
          <span>{option.name}</span>
        </label>
      ))}
    </div>
    <div className="form-row">
      <div className="field">
        <span className="mono">Logo placement</span>
        <div className="segmented segmented-small">
          {logoPlacements.map((option) => (
            <button
              aria-pressed={details.placement === option}
              key={option}
              onClick={() => setDetail("placement", option)}
              type="button"
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="mono">Name thread · {thread.name}</span>
        <div className="threads">
          {threadColors
            .filter((option) => option.name !== "White")
            .map((option) => (
              <button
                aria-label={`${option.name} thread`}
                aria-pressed={thread.name === option.name}
                key={option.name}
                onClick={() => setDetail("thread", option.name)}
                style={{ background: option.value }}
                title={option.name}
                type="button"
              />
            ))}
        </div>
      </div>
    </div>
    </>
  );
}
