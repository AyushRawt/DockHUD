import React, { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import 'xterm/css/xterm.css';

interface TerminalPanelProps {
    containerId: string;
    containerName: string;
    isActive: boolean;
}

const MOCK_MESSAGES = [
    'Welcome to DRM Terminal\r\n',
    '(Mock mode — not connected to a real container)\r\n\r\n',
    '$ ls /\r\n',
    'bin  boot  dev  etc  home  lib  media  mnt  opt  proc  root  run  sbin  srv  sys  tmp  usr  var\r\n\r\n',
    '$ echo "Docker Resource Monitor"\r\n',
    'Docker Resource Monitor\r\n\r\n',
    '$ '
];

export const TerminalPanel: React.FC<TerminalPanelProps> = ({ containerId, isActive }) => {
    const { t } = useTranslation();
    const terminalRef = useRef<HTMLDivElement>(null);
    const xtermRef = useRef<Terminal | null>(null);
    const fitAddonRef = useRef<FitAddon | null>(null);
    const mountedRef = useRef(false);

    useEffect(() => {
        if (!isActive || !terminalRef.current || mountedRef.current) return;
        mountedRef.current = true;

        const term = new Terminal({
            cursorBlink: true,
            fontSize: 13,
            fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
            theme: {
                background: '#0d1526',
                foreground: '#e2e8f0',
                cursor: '#6366f1',
                selectionBackground: 'rgba(99, 102, 241, 0.3)',
                black: '#1e293b',
                red: '#f87171',
                green: '#34d399',
                yellow: '#fbbf24',
                blue: '#60a5fa',
                magenta: '#c084fc',
                cyan: '#22d3ee',
                white: '#e2e8f0',
                brightBlack: '#475569',
                brightBlue: '#93c5fd',
                brightGreen: '#6ee7b7',
                brightRed: '#fca5a5',
                brightYellow: '#fde68a',
                brightMagenta: '#d8b4fe',
                brightCyan: '#67e8f9',
                brightWhite: '#f1f5f9'
            },
            scrollback: 1000,
            convertEol: true
        });

        const fitAddon = new FitAddon();
        term.loadAddon(fitAddon);
        term.open(terminalRef.current);
        fitAddon.fit();

        xtermRef.current = term;
        fitAddonRef.current = fitAddon;

        const bridge = (window as unknown as Record<string, unknown>).drm as Record<string, unknown> | undefined;

        if (!bridge || !containerId.startsWith('mock')) {
            // Browser mode or no exec support — show mock prompt
            term.writeln('\x1b[1;34m╔══════════════════════════════════════╗\x1b[0m');
            term.writeln('\x1b[1;34m║     DRM Interactive Terminal          ║\x1b[0m');
            term.writeln('\x1b[1;34m╚══════════════════════════════════════╝\x1b[0m');
            term.writeln('');
            let msgIndex = 0;
            const writeNext = () => {
                if (msgIndex < MOCK_MESSAGES.length) {
                    term.write(MOCK_MESSAGES[msgIndex]);
                    msgIndex += 1;
                    if (msgIndex < MOCK_MESSAGES.length - 1) {
                        setTimeout(writeNext, 180);
                    }
                }
            };
            setTimeout(writeNext, 300);

            // Echo input locally
            let currentLine = '';
            term.onKey(({ key, domEvent }) => {
                const code = domEvent.keyCode;
                if (code === 13) {
                    term.writeln('');
                    term.write(`$ `);
                    currentLine = '';
                } else if (code === 8) {
                    if (currentLine.length > 0) {
                        currentLine = currentLine.slice(0, -1);
                        term.write('\b \b');
                    }
                } else {
                    currentLine += key;
                    term.write(key);
                }
            });
        }

        const handleResize = () => fitAddon.fit();
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            term.dispose();
            xtermRef.current = null;
            fitAddonRef.current = null;
            mountedRef.current = false;
        };
    }, [isActive, containerId, t]);

    return (
        <div className="terminal-panel-wrapper">
            <div className="terminal-toolbar">
                <span className="terminal-dot terminal-dot-red" />
                <span className="terminal-dot terminal-dot-yellow" />
                <span className="terminal-dot terminal-dot-green" />
                <span className="terminal-title">bash — {containerId.slice(0, 12)}</span>
            </div>
            <div className="terminal-xterm" ref={terminalRef} />
        </div>
    );
};
