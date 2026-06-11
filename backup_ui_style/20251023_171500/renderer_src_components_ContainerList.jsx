import React from 'react';
import ContainerRow from './ContainerRow.jsx';

export default function ContainerList({
	containers,
	statsStore,
	selectedId,
	onSelect,
	isLoading,
	error
}) {
	if (error) {
		return (
			<div className="space-y-3 p-4">
				<h2 className="text-lg font-semibold text-red-400">Docker engine unavailable</h2>
				<p className="text-sm text-slate-300">
					{error}
					<br />
					On Windows ensure Docker Desktop is running and that the setting “Expose daemon on tcp://localhost:2375 without TLS” is enabled. On Linux ensure your user has
					access to /var/run/docker.sock.
				</p>
			</div>
		);
	}

	if (isLoading) {
		return (
			<div className="space-y-4 p-4">
				<div className="animate-pulse rounded bg-slate-800/70 p-4" />
				<div className="animate-pulse rounded bg-slate-800/70 p-4" />
				<div className="animate-pulse rounded bg-slate-800/70 p-4" />
			</div>
		);
	}

	if (!containers.length) {
		return (
			<div className="space-y-3 p-4 text-sm text-slate-300">
				<h2 className="text-lg font-semibold text-slate-100">No containers detected</h2>
				<p>
					Start a Docker container or switch to mock mode with <code className="rounded bg-slate-800 px-2 py-0.5">DRM_MOCK=true</code> to explore the UI without Docker.
				</p>
			</div>
		);
	}

	return (
		<div>
			<div className="border-b border-slate-800 px-4 py-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
				Containers
			</div>
			<ul className="divide-y divide-slate-800">
				{containers.map((container) => (
					<li key={container.id}>
						<ContainerRow
							container={container}
							stats={statsStore.get(container.id)}
							isSelected={selectedId === container.id}
							onSelect={onSelect}
						/>
					</li>
				))}
			</ul>
		</div>
	);
}