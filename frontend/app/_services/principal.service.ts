import { computed, effect, inject, Injector, Service, signal } from '@angular/core';
import { Principal } from '../../generated-api';

/**
 * Service that keeps and provides the currently authenticated principal, if any.
 */
@Service()
export class PrincipalService {

    private readonly injector = inject(Injector);

    /** Internal principal value, null if unknown, undefined when unauthenticated. */
    private readonly _principal = signal<Principal | undefined | null>(null);

    /**
     * The last available principal presented as a Promise, which will get resolved as soon as its status becomes
     * definite. Intended to be used solely in guards.
     */
    get principalAsync(): Promise<Principal | undefined> {
        return new Promise(resolve => {
            const ref = effect(
                () => {
                    const p = this._principal();
                    // null means the principal is being initialised/fetched
                    if (p === null) {
                        return;
                    }
                    // Any other value is definitive
                    resolve(p);
                    ref.destroy();
                },
                {injector: this.injector});
        });
    }

    /** Current principal as a signal. Will return undefined until the real status becomes known. */
    readonly principal = computed<Principal | undefined>(() => this._principal() ?? undefined);

    /** Whether the authentication status is known (definitive). */
    readonly isAuthStatusKnown = computed<boolean>(() => this._principal() !== null);

    /** Whether the user is authenticated. */
    readonly isAuthenticated = computed<boolean>(() => !!this._principal());

    // noinspection CommaExpressionJS
    /** Timestamp of the last time the principal was updated (fetched or reset). */
    readonly updatedTime = computed(() => (this.principal(), Date.now()));

    /** Set the current principal value, or remove it if `undefined` is passed. */
    setPrincipal(p: Principal | undefined) {
        this._principal.set(p);
    }
}
