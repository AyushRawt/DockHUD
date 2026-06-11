import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import './ComposePanel.css';

interface ComposeContainer {
    id: string;
    name: string;
    state: string;
    status: string;
}

interface ComposeProject {
    project: string;
    containers: ComposeContainer[];
}

interface ComposeBridge {
    listCompose: () => Promise<ComposeProject[]>;
    composeUp: (projectDir: string) => Promise<string>;
    composeDown: (projectDir: string) => Promise<string>;
}

interface ComposePanelProps {
    isOpen: boolean;
    onClose: () => void;
}

const getComposeBridge = (): ComposeBridge | null => {
    const b = (window as unknown as Record<string, unknown>).drm as ComposeBridge | undefined;
    if (b?.listCompose) return b;
    return null;
};

export const ComposePanel: React.FC<ComposePanelProps> = ({ isOpen, onClose }) => {
    const { t } = useTranslation();
    const [projects, setProjects] = useState<ComposeProject[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [busyProject, setBusyProject] = useState<string | null>(null);

    const loadProjects = useCallback(async () => {
        const bridge = getComposeBridge();
        if (!bridge) return;
        setIsLoading(true);
        try {
            const list = await bridge.listCompose();
            setProjects(list);
        } catch (err) {
            console.error('[ComposePanel] Failed to list compose projects:', err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isOpen) void loadProjects();
    }, [isOpen, loadProjects]);

    useEffect(() => {
        if (!isOpen) return;
        const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', handler);
        return () => document.removeEventListener('keydown', handler);
    }, [isOpen, onClose]);

    const handleAction = useCallback(async (project: string, action: 'up' | 'down') => {
        const bridge = getComposeBridge();
        if (!bridge) return;
        setBusyProject(project);
        try {
            if (action === 'up') {
                await bridge.composeUp(project);
            } else {
                await bridge.composeDown(project);
            }
            await loadProjects();
        } catch (err) {
            window.alert(err instanceof Error ? err.message : String(err));
        } finally {
            setBusyProject(null);
        }
    }, [loadProjects]);

    if (!isOpen) return null;

    return (
        <div className="compose-panel-overlay" role="dialog" aria-modal="true" aria-labelledby="compose-panel-title">
            <div className="compose-overlay-bg" onClick={onClose} />
            <div className="compose-panel glass-card">
                <header className="compose-header">
                    <div>
                        <h2 id="compose-panel-title">🐙 {t('compose.title')}</h2>
                        <p className="compose-subtitle">{t('compose.subtitle')}</p>
                    </div>
                    <button type="button" className="compose-close-btn" onClick={onClose} aria-label={t('compose.close')}>×</button>
                </header>

                <div className="compose-body">
                    {isLoading ? (
                        <div className="compose-loading">Loading projects...</div>
                    ) : projects.length === 0 ? (
                        <div className="compose-empty">
                            <p className="compose-empty-title">{t('compose.noProjects')}</p>
                            <p className="compose-empty-desc">{t('compose.noProjectsDesc')}</p>
                        </div>
                    ) : (
                        <div className="compose-list">
                            {projects.map((proj) => {
                                const allRunning = proj.containers.every((c) => c.state === 'running');
                                const isBusy = busyProject === proj.project;
                                return (
                                    <div key={proj.project} className="compose-project-card">
                                        <div className="compose-project-header">
                                            <div className="compose-project-info">
                                                <span className="compose-project-name">{proj.project}</span>
                                                <span className="compose-project-count">
                                                    {proj.containers.length} {t('compose.containers')}
                                                </span>
                                            </div>
                                            <div className="compose-project-actions">
                                                <button
                                                    type="button"
                                                    className="compose-btn compose-btn-up"
                                                    onClick={() => void handleAction(proj.project, 'up')}
                                                    disabled={isBusy || allRunning}
                                                    title={t('compose.up')}
                                                >
                                                    ▶ {t('compose.up')}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="compose-btn compose-btn-down"
                                                    onClick={() => void handleAction(proj.project, 'down')}
                                                    disabled={isBusy}
                                                    title={t('compose.down')}
                                                >
                                                    ■ {t('compose.down')}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="compose-container-list">
                                            {proj.containers.map((c) => (
                                                <div key={c.id} className="compose-container-row">
                                                    <span className={`compose-state-dot ${c.state}`} aria-hidden="true" />
                                                    <span className="compose-container-name">{c.name}</span>
                                                    <span className="compose-container-status">{c.status}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
