import React, { useEffect, useMemo, useState } from 'react';
import './CreateContainerPanel.css';

export interface CreateContainerFormValues {
  image: string;
  name: string;
  ports: string;
  env: string;
  volumes: string;
  autoStart: boolean;
}

interface CreateContainerPanelProps {
  isOpen: boolean;
  isSubmitting: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (values: CreateContainerFormValues) => void;
}

const defaultFormState: CreateContainerFormValues = {
  image: '',
  name: '',
  ports: '',
  env: '',
  volumes: '',
  autoStart: true
};

export const CreateContainerPanel: React.FC<CreateContainerPanelProps> = ({
  isOpen,
  isSubmitting,
  error,
  onClose,
  onSubmit
}) => {
  const [form, setForm] = useState<CreateContainerFormValues>(defaultFormState);

  useEffect(() => {
    if (isOpen) {
      setForm(defaultFormState);
    }
  }, [isOpen]);

  const isValid = useMemo(() => form.image.trim().length > 0, [form.image]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const target = event.target;
    const { name, value } = target;
    const nextValue = target instanceof HTMLInputElement && target.type === 'checkbox' ? target.checked : value;
    setForm((previous) => ({
      ...previous,
      [name]: nextValue
    }));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid || isSubmitting) {
      return;
    }
    onSubmit(form);
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="create-panel-overlay" role="dialog" aria-modal="true" aria-labelledby="create-container-title">
      <div className="create-panel" role="document">
        <header className="create-panel-header">
          <div>
            <h2 id="create-container-title">Create Container</h2>
            <p className="create-panel-subtitle">Provide an image and optional runtime configuration.</p>
          </div>
          <button type="button" className="close-button" onClick={onClose} aria-label="Close create container panel">
            ×
          </button>
        </header>

        <form className="create-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="create-image">Image *</label>
            <input
              id="create-image"
              name="image"
              type="text"
              placeholder="nginx:latest"
              value={form.image}
              onChange={handleChange}
              required
              autoFocus
            />
            <p className="field-hint">Provide a local image tag or remote registry reference.</p>
          </div>

          <div className="form-field">
            <label htmlFor="create-name">Container Name</label>
            <input
              id="create-name"
              name="name"
              type="text"
              placeholder="Optional custom name"
              value={form.name}
              onChange={handleChange}
            />
            <p className="field-hint">Leave empty to let Docker assign a random name.</p>
          </div>

          <div className="form-field">
            <label htmlFor="create-ports">Port mappings</label>
            <textarea
              id="create-ports"
              name="ports"
              placeholder="8080:80\n443:443/tcp"
              value={form.ports}
              onChange={handleChange}
              rows={3}
            />
            <p className="field-hint">One mapping per line using host:container or host:container/protocol. Protocol defaults to tcp.</p>
          </div>

          <div className="form-field">
            <label htmlFor="create-env">Environment variables</label>
            <textarea
              id="create-env"
              name="env"
              placeholder={"NODE_ENV=production\nAPI_KEY=..."}
              value={form.env}
              onChange={handleChange}
              rows={3}
            />
            <p className="field-hint">Provide KEY=VALUE pairs, one per line.</p>
          </div>

          <div className="form-field">
            <label htmlFor="create-volumes">Volumes / bind mounts</label>
            <textarea
              id="create-volumes"
              name="volumes"
              placeholder="C:\\data:/app/data"
              value={form.volumes}
              onChange={handleChange}
              rows={2}
            />
            <p className="field-hint">Use hostPath:containerPath syntax per line.</p>
          </div>

          <label className="checkbox-field">
            <input
              type="checkbox"
              name="autoStart"
              checked={form.autoStart}
              onChange={handleChange}
            />
            <span>Start container immediately after creation</span>
          </label>

          {error && <div className="form-error" role="alert">{error}</div>}

          <div className="create-panel-actions">
            <button type="button" onClick={onClose} className="secondary-button" disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="primary-button" disabled={!isValid || isSubmitting}>
              {isSubmitting ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
