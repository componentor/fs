/**
 * Main-thread service-worker bridge for worker-hosted VFS instances.
 *
 * `navigator.serviceWorker` is not exposed in worker scopes on Safari and
 * Firefox, so a VFS instance running inside a worker cannot register or
 * message the multi-tab broker service worker itself. This helper runs on the
 * main thread, owns the real `navigator.serviceWorker`, and forwards the
 * worker instance's broker messages (including transferred MessagePorts) to it.
 *
 * Only OUTBOUND messages (worker → SW) need forwarding: the SW's replies to a
 * leader's control port, and a follower's leader-port traffic, all flow
 * directly through the MessageChannel ports that were transferred along with
 * those outbound messages — they never pass back through this bridge.
 *
 * Usage:
 *   // main thread
 *   const channel = new MessageChannel();
 *   createServiceWorkerBridge(channel.port1, { ns: 'app' });
 *   worker.postMessage({ swBridge: channel.port2 }, [channel.port2]);
 *
 *   // worker
 *   const fs = new VFSFileSystem({ root: '/app', swBridge: receivedPort });
 */
export interface ServiceWorkerBridgeOptions {
    /** Namespace — must match the VFS instance's namespace (derived from root). */
    ns: string;
    /** Service worker script URL. Defaults to the bundled broker resolved
     *  relative to this module. Override when bundled elsewhere. */
    swUrl?: string;
    /** Registration scope. Defaults to `./${ns}/` relative to the SW URL. */
    swScope?: string;
}
/**
 * Begin bridging a worker-hosted VFS instance's service-worker broker
 * messages to the real service worker on this (main) thread.
 *
 * Returns a function that tears the bridge down.
 */
export declare function createServiceWorkerBridge(bridgePort: MessagePort, opts: ServiceWorkerBridgeOptions): () => void;
