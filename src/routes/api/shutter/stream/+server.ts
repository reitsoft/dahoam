import type { RequestHandler } from './$types';
import { shutterStates, mqttEvents } from '$lib/server/mqtt';

export const GET: RequestHandler = () => {
	let cleanup = () => {};

	const stream = new ReadableStream({
		start(controller) {
			const encoder = new TextEncoder();
			const write = (text: string) => {
				try {
					controller.enqueue(encoder.encode(text));
				} catch {
					cleanup();
				}
			};
			const send = (event: string, data: unknown) =>
				write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

			const onUpdate = (data: unknown) => send('update', data);
			const keepAlive = setInterval(() => write(': ping\n\n'), 20_000);

			cleanup = () => {
				clearInterval(keepAlive);
				mqttEvents.off('update', onUpdate);
			};

			mqttEvents.on('update', onUpdate);
			send('snapshot', Object.fromEntries(shutterStates));
		},
		cancel() {
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache',
			Connection: 'keep-alive'
		}
	});
};