"use client";

import React, { type FormEvent, useState } from "react";

import type { RoleCaptureResponse } from "../lib/dataModels";
import { getFrontendServices } from "../lib/services";

type Phase = "idle" | "submitting" | "success" | "error";

interface CaptureRoleFormProps {
  onCaptured?: (result: RoleCaptureResponse) => void;
}

export function CaptureRoleForm({ onCaptured }: CaptureRoleFormProps) {
  const services = getFrontendServices();
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<RoleCaptureResponse | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPhase("submitting");
    setErrorMessage(null);
    setResult(null);

    try {
      const response = await services.roles.captureRole({
        title,
        company,
        url: url.trim() || null,
        description,
      });
      setResult(response);
      setPhase("success");
      onCaptured?.(response);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Something went wrong. Please try again.",
      );
      setPhase("error");
    }
  }

  function resetForm() {
    setTitle("");
    setCompany("");
    setUrl("");
    setDescription("");
    setPhase("idle");
    setErrorMessage(null);
    setResult(null);
  }

  const submitDisabled =
    phase === "submitting" || title.trim().length === 0 || company.trim().length === 0;

  return (
    <section>
      {phase !== "success" ? (
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-grid-2col">
            <label className="form-label" htmlFor="role-title">
              Role title
              <input
                className="form-input"
                id="role-title"
                onChange={(event) => setTitle(event.target.value)}
                required
                value={title}
              />
            </label>
            <label className="form-label" htmlFor="role-company">
              Company
              <input
                className="form-input"
                id="role-company"
                onChange={(event) => setCompany(event.target.value)}
                required
                value={company}
              />
            </label>
          </div>

          <label className="form-label" htmlFor="role-url">
            Posting URL (optional)
            <input
              className="form-input"
              id="role-url"
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://..."
              type="url"
              value={url}
            />
            <span className="form-helper">Saved as a reference link; the page is not fetched.</span>
          </label>

          <label className="form-label" htmlFor="role-description">
            Role description (optional)
            <textarea
              className="form-textarea"
              id="role-description"
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Paste the role description text here"
              rows={8}
              value={description}
            />
          </label>

          <div>
            <button
              className={`btn btn-primary${phase === "submitting" ? " btn-loading" : ""}`}
              disabled={submitDisabled}
              type="submit"
            >
              {phase === "submitting" ? "Saving" : "Save role"}
            </button>
          </div>
        </form>
      ) : null}

      {errorMessage ? (
        <div className="alert alert-error mt-md" role="alert" aria-live="assertive">
          <strong>Capture failed</strong>
          <p>{errorMessage}</p>
        </div>
      ) : null}

      {phase === "success" && result ? (
        <output aria-live="polite">
          <div className="alert alert-success mt-md">
            <p>
              Role captured: <strong>{result.title}</strong> at <strong>{result.company}</strong>.
            </p>
          </div>
          <button className="btn btn-secondary mt-md" onClick={resetForm} type="button">
            Capture another role
          </button>
        </output>
      ) : null}
    </section>
  );
}
