import { computed, inject, Injectable } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { BehaviorSubject, first, Observable, of, ReplaySubject, switchMap, tap } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';
import { NgbConfig, NgbToastConfig } from '@ng-bootstrap/ng-bootstrap';
import { ApiGeneralService, InstanceConfig, InstancePluginConfig, InstanceStaticConfig, ReleaseMetadata } from '../../generated-api';
import { DynamicConfig } from '../_models/config';
import { PrincipalService } from './principal.service';

declare global {
    // noinspection JSUnusedGlobalSymbols
    interface Window {
        Cypress?: never; // Set when run under Cypress
    }
}

@Injectable({
    providedIn: 'root',
})
export class ConfigService {

    private readonly api = inject(ApiGeneralService);
    private readonly principalSvc = inject(PrincipalService);

    /** Toast hiding delay in milliseconds. */
    static readonly TOAST_DELAY = 10_000;

    /** Whether the system is running under an end-2-end test. */
    readonly isUnderTest = !!window.Cypress;

    /**
     * Observable for instance configuration obtained from the server. Supposed to only be used during app
     * initialisation, because once it's complete one can start using the cached configs (staticConfig etc.)
     */
    readonly config$ = new ReplaySubject<InstanceConfig>(1);

    private _staticConfig?: InstanceStaticConfig;
    private _pluginConfig?: InstancePluginConfig;
    private readonly _dynamicReload$ = new BehaviorSubject<void>(undefined);

    /** @deprecated Dynamic instance configuration obtained from the server. */ // TODO remove
    readonly dynamicConfig$ = this._dynamicReload$
        .pipe(
            // Fetch the config from the backend
            switchMap(() => this.api.configGet()),
            // Notify the observable
            tap(this.config$),
            // Store its static/plugin parts permanently
            tap(cfg => {
                this._staticConfig = cfg.staticConfig;
                this._pluginConfig = cfg.pluginConfig ?? {};
            }),
            // Convert the dynamic part into a map
            map(cfg => new DynamicConfig(cfg.dynamicConfig)),
            // Cache the last result
            shareReplay(1));

    /** Dynamic instance configuration as a signal. */
    readonly dynamicConfig = toSignal(this.dynamicConfig$);

    /** Latest Comentario versions resource (periodically updated). */
    private readonly rsVersion = rxResource({
        params: () => this.principalSvc.isAuthenticated() ? {isSuper: this.principalSvc.principal()?.isSuperuser} : undefined,
        stream: ({params}) => params.isSuper ? this.api.configVersionsGet() : of(undefined),
    });

    /** Latest release metadata, if available. Only available for a superuser. */
    readonly latestRelease = computed<ReleaseMetadata | undefined>(() => this.rsVersion.hasValue() ? this.rsVersion.value().latestRelease : undefined);

    /** Whether an upgrade is available for the current Comentario version. Only available for a superuser. */
    readonly isUpgradable = computed<boolean | undefined>(() => this.rsVersion.hasValue() ? this.rsVersion.value().isUpgradable : undefined);

    /** Enabled extensions resource. */
    readonly rsExtensions = rxResource({
        // This endpoint requires the user to be authenticated
        params: () => this.principalSvc.isAuthenticated() ? {} : undefined,
        stream: () => this.api.configExtensionsGet().pipe(map(r => r.extensions)),
    });

    constructor() {
        // Disable animations with e2e to speed up the tests
        inject(NgbConfig).animation = !this.isUnderTest;
        inject(NgbToastConfig).delay = ConfigService.TOAST_DELAY;

        // Refetch the versions data once in a while
        setInterval(() => this.rsVersion.reload(), 3600 * 1000);
    }

    /**
     * Static instance configuration obtained from the server. Only available after the app initialisation has finished.
     */
    get staticConfig(): InstanceStaticConfig {
        if (!this._staticConfig) {
            throw Error('App initialisation is not complete, no static config available yet.');
        }
        return this._staticConfig;
    }

    /**
     * Plugin instance configuration obtained from the server. Only available after the app initialisation has finished.
     */
    get pluginConfig(): InstancePluginConfig {
        if (!this._pluginConfig) {
            throw Error('App initialisation is not complete, no plugin config available yet.');
        }
        return this._pluginConfig;
    }
    /**
     * Initialise the app configuration.
     */
    init(): Observable<unknown> {
        return this.dynamicConfig$.pipe(first());
    }

    /**
     * Returns whether the length of the provided array (representing a portion of fetched data) is equal to the
     * configured result page size, or greater.
     * @param d The array to check.
     */
    canLoadMore(d: any[] | null | undefined): boolean {
        return (d?.length ?? 0) >= this.staticConfig.resultPageSize;
    }

    /**
     * Trigger an update of the dynamic configuration.
     */
    dynamicReload(): void {
        this._dynamicReload$.next(undefined);
    }
}
