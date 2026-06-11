import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import './UpdateBanner.css';

interface UpdateInfo {
    version: string;
}

type UpdateState = 'available' | 'downloading' | 'ready' | null;

interface UpdateBridge {
    onUpdateAvailable?: (cb: (info: UpdateInfo) => void) => (() => void) | void;
    onUpdateDownloaded?: (cb: (info: UpdateInfo) => void) => (() => void) | void;
    installUpdate?: () => Promise<void>;
}

export const UpdateBanner: React.FC = () => {
    const { t } = useTranslation();
    const [state, setState] = useState<UpdateState>(null);
    const [version, setVersion] = useState('');
    const [isDismissed, setIsDismissed] = useState(false);

    useEffect(() => {
        const bridge = (window as unknown as Record<string, unknown>).drm as UpdateBridge | undefined;
        if (!bridge) return;

        const unsubAvailable = bridge.onUpdateAvailable?.((info) => {
            setVersion(info.version ?? '');
            setState('available');
        });

        const unsubDownloaded = bridge.onUpdateDownloaded?.((info) => {
            setVersion(info.version ?? '');
            setState('ready');
        });

        return () => {
            if (typeof unsubAvailable === 'function') unsubAvailable();
            if (typeof unsubDownloaded === 'function') unsubDownloaded();
        };
    }, []);

    const handleInstall = async () => {
        const bridge = (window as unknown as Record<string, unknown>).drm as UpdateBridge | undefined;
        if (bridge?.installUpdate) {
            await bridge.installUpdate();
        }
    };

    if (!state || isDismissed) return null;

    return (
        <div className={`update-banner update-banner-${state}`} role="alert">
            <span className="update-icon">
                {state === 'ready' ? '🚀' : state === 'downloading' ? '⬇️' : '🔔'}
            </span>
            <span className="update-message">
                {state === 'available' && t('update.available', { version })}
                {state === 'downloading' && t('update.downloading')}
                {state === 'ready' && t('update.ready')}
            </span>
            <div className="update-actions">
                {state === 'ready' && (
                    <button type="button" className="update-install-btn" onClick={() => void handleInstall()}>
                        {t('update.install')}
                    </button>
                )}
                <button type="button" className="update-dismiss-btn" onClick={() => setIsDismissed(true)}>
                    {t('update.dismiss')}
                </button>
            </div>
        </div>
    );
};
