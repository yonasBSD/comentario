import { Utils } from './utils';
import { UUID } from './models';

export interface WebSocketMessage {
    readonly domain?:        UUID;   // ID of the domain the message is for
    readonly path?:          string; // Path on the domain
    readonly comment?:       UUID;   // ID of the comment
    readonly parentComment?: UUID;   // ID of the parent comment
    readonly action?:        string; // Action
}

/**
 * Client that subscribes to comment updates via WebSockets.
 */
export class WebSocketClient {

    private ws?: WebSocket;
    private connectDelay = 1000;

    /** Whether the client has been closed for good, meaning no (re)connection may be attempted anymore. */
    private closed = false;

    private readonly baseUrl: string;

    constructor(
        baseUrl: string,
        private readonly domainId: string,
        private readonly pagePath: string,
        private readonly onIncomingMessage: (msg: WebSocketMessage) => void,
    ) {
        // Determine the base URL by replacing the protocol to websockets
        const u = new URL(baseUrl);
        u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
        this.baseUrl = u.href;

        // Initiate a connection
        this.connect();
    }

    /**
     * Close the websocket connection, if any, and stop any further reconnection attempts. The client cannot be reused
     * afterwards.
     */
    close() {
        this.closed = true;

        // Detach the socket before closing it, so that the close handler becomes a no-op
        const ws = this.ws;
        this.ws = undefined;
        ws?.close();
    }

    private connect() {
        // Don't bother if the client has been closed in the meantime
        if (this.closed) {
            return;
        }

        // Initiate a websocket connection
        this.ws = new WebSocket(Utils.joinUrl(this.baseUrl, 'ws/comments'));

        // Subscribe to the current domain/page whenever the connection is ready
        this.ws.onopen    = () => this.handleOpen();
        this.ws.onclose   = e => this.handleClose(e);
        this.ws.onmessage = e => this.handleIncoming(e.data);
        this.ws.onerror   = e => this.handleError(e);

        // Double the next connection delay, maximising it at roughly four minutes
        if (this.connectDelay < 256_000) {
            this.connectDelay *= 2;
        }
    }

    private handleOpen() {
        // Reset the delay to one second on successful connection
        this.connectDelay = 1000;

        // Send page subscription params to the server
        const msg: WebSocketMessage = {
            domain: this.domainId,
            path:   this.pagePath,
        };
        this.ws?.send(JSON.stringify(msg));
    }

    private handleClose(e: CloseEvent) {
        console.debug('WebSocketClient: websocket is closed', e);
        this.ws = undefined;

        // Don't reconnect if the client has been closed for good
        if (this.closed) {
            return;
        }

        // Schedule reopening the socket
        setTimeout(() => this.connect(), this.connectDelay);
    }

    private handleIncoming(data: any) {
        // Ignore any message arriving after the client has been closed
        if (this.closed) {
            return;
        }

        // Try to parse the incoming message as JSON-encoded WebSocketMessage
        try {
            this.onIncomingMessage(JSON.parse(data));
        } catch (e) {
            console.error('WebSocketClient: Failed to parse incoming message', e);
        }
    }

    private handleError(e: Event) {
        console.error('WebSocketClient: websocket error', e);
        this.ws?.close();
    }
}
