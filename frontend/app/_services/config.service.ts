import { computed, effect, inject, Injectable, Injector } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { of } from 'rxjs';
import { map } from 'rxjs/operators';
import { NgbConfig, NgbToastConfig } from '@ng-bootstrap/ng-bootstrap';
import { ApiGeneralService, InstancePluginConfig, InstanceStaticConfig, ReleaseMetadata } from '../../generated-api';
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

    private readonly injector = inject(Injector);
    private readonly api = inject(ApiGeneralService);
    private readonly principalSvc = inject(PrincipalService);

    /** Toast hiding delay in milliseconds. */
    static readonly TOAST_DELAY = 10_000;

    /** Whether the system is running under an end-2-end test. */
    readonly isUnderTest = !!window.Cypress;

    private _staticConfig?: InstanceStaticConfig;
    private _pluginConfig?: InstancePluginConfig;

    /** Instance config resource.*/
    private readonly rsConfig = rxResource({stream: () => this.api.configGet()});

    /**
     * Dynamic instance configuration as a signal. Since fetching happens during the app's initialisation, the value is
     * always available (after that), but it will error if config fetching failed.
     */
    readonly dynamicConfig = computed<DynamicConfig>(() => new DynamicConfig(this.rsConfig.value()?.dynamicConfig));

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
    async init(): Promise<void> {
        return new Promise((resolve, reject) => {
            const ref = effect(
                () => {
                    switch (this.rsConfig.status()) {
                        // Reject on config load error
                        case 'error':
                            reject(this.rsConfig.error());
                            break;

                        // Config is available
                        case 'resolved': {
                            // Cache static/plugin configs
                            const cfg = this.rsConfig.value()!;
                            this._staticConfig = cfg.staticConfig;
                            this._pluginConfig = cfg.pluginConfig ?? {};

                            // Resolve the init promise
                            resolve();
                            break;
                        }

                        // Any other status: keep waiting
                        default:
                            return;
                    }
                    ref.destroy();
                },
                {injector: this.injector});
        });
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
        this.rsConfig.reload();
    }
}
