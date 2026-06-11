import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import './ImagesPanel.css';

interface DockerImage {
    id: string;
    name: string;
    tag: string;
    size: number;
    created: number;
}

interface ImagesBridge {
    listImages: () => Promise<DockerImage[]>;
    pullImage: (name: string, tag: string) => Promise<{ status: string }>;
    removeImage: (id: string, force?: boolean) => Promise<boolean>;
}

interface ImagesPanelProps {
    isOpen: boolean;
    onClose: () => void;
}

const formatBytes = (bytes: number) => {
    if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
    if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
    return `${Math.round(bytes / 1024)} KB`;
};

const getImageBridge = (): ImagesBridge | null => {
    const b = (window as unknown as Record<string, unknown>).drm as ImagesBridge | undefined;
    if (b && typeof b.listImages === 'function') return b;
    return null;
};

export const ImagesPanel: React.FC<ImagesPanelProps> = ({ isOpen, onClose }) => {
    const { t } = useTranslation();
    const [images, setImages] = useState<DockerImage[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isPulling, setIsPulling] = useState(false);
    const [pullInput, setPullInput] = useState('');
    const [pullError, setPullError] = useState<string | null>(null);
    const [pullSuccess, setPullSuccess] = useState<string | null>(null);
    const panelRef = useRef<HTMLDivElement>(null);

    const loadImages = useCallback(async () => {
        const bridge = getImageBridge();
        setIsLoading(true);
        try {
            if (bridge) {
                const list = await bridge.listImages();
                setImages(list);
            }
        } catch (err) {
            console.error('[ImagesPanel] Failed to list images:', err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isOpen) void loadImages();
    }, [isOpen, loadImages]);

    useEffect(() => {
        if (!isOpen) return;
        const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', handler);
        return () => document.removeEventListener('keydown', handler);
    }, [isOpen, onClose]);

    const handlePull = useCallback(async () => {
        const bridge = getImageBridge();
        const trimmed = pullInput.trim();
        if (!trimmed || !bridge) return;

        const [name, tag = 'latest'] = trimmed.split(':');
        setPulling(true);
        setPullError(null);
        setPullSuccess(null);
        try {
            const result = await bridge.pullImage(name, tag);
            setPullSuccess(result?.status ?? 'Pull complete');
            setPullInput('');
            await loadImages();
        } catch (err) {
            setPullError(err instanceof Error ? err.message : String(err));
        } finally {
            setIsPulling(false);
        }
    }, [pullInput, loadImages]);

    const setPulling = (v: boolean) => setIsPulling(v);

    const handleRemove = useCallback(async (img: DockerImage) => {
        const bridge = getImageBridge();
        if (!bridge) return;
        const label = `${img.name}:${img.tag}`;
        if (!window.confirm(t('images.confirmRemove', { name: label }))) return;
        try {
            await bridge.removeImage(img.id, false);
            await loadImages();
        } catch (err) {
            window.alert(err instanceof Error ? err.message : String(err));
        }
    }, [loadImages, t]);

    if (!isOpen) return null;

    return (
        <div className="images-panel-overlay" role="dialog" aria-modal="true" aria-labelledby="images-panel-title">
            <div className="images-overlay-bg" onClick={onClose} />
            <div className="images-panel glass-card" ref={panelRef}>
                <header className="images-header">
                    <div>
                        <h2 id="images-panel-title">🖼️ {t('images.title')}</h2>
                        <p className="images-subtitle">{t('images.subtitle')}</p>
                    </div>
                    <button type="button" className="images-close-btn" onClick={onClose} aria-label={t('images.close')}>×</button>
                </header>

                {/* Pull form */}
                <div className="images-pull-form">
                    <input
                        type="text"
                        className="images-pull-input"
                        placeholder={t('images.pullPlaceholder')}
                        value={pullInput}
                        onChange={(e) => { setPullInput(e.target.value); setPullError(null); setPullSuccess(null); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') void handlePull(); }}
                        disabled={isPulling}
                    />
                    <button type="button" className="images-pull-btn" onClick={handlePull} disabled={isPulling || !pullInput.trim()}>
                        {isPulling ? t('images.pulling') : t('images.pull')}
                    </button>
                </div>
                {pullError && <p className="images-error">{pullError}</p>}
                {pullSuccess && <p className="images-success">{pullSuccess}</p>}

                {/* Table */}
                <div className="images-table-wrapper">
                    {isLoading ? (
                        <div className="images-loading">Loading images...</div>
                    ) : images.length === 0 ? (
                        <div className="images-empty">{t('images.noImages')}</div>
                    ) : (
                        <table className="images-table">
                            <thead>
                                <tr>
                                    <th>{t('images.name')}</th>
                                    <th>{t('images.tag')}</th>
                                    <th>{t('images.size')}</th>
                                    <th>{t('images.created')}</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {images.map((img) => (
                                    <tr key={img.id}>
                                        <td className="img-name">{img.name}</td>
                                        <td><span className="img-tag">{img.tag}</span></td>
                                        <td>{formatBytes(img.size)}</td>
                                        <td>{new Date(img.created * 1000).toLocaleDateString()}</td>
                                        <td>
                                            <button
                                                type="button"
                                                className="img-remove-btn"
                                                onClick={() => void handleRemove(img)}
                                                aria-label={`${t('images.remove')} ${img.name}:${img.tag}`}
                                            >
                                                {t('images.remove')}
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
};
