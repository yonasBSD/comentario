import { computed, effect, inject, Injectable, Injector, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiGeneralService, Domain, DomainExtension, DomainGet200Response, DomainUser, DomainUserRole, Principal } from '../../../../generated-api';
import { LocalSettingService } from '../../../_services/local-setting.service';
import { DynamicConfig } from '../../../_models/config';
import { Utils } from '../../../_utils/utils';
import { PrincipalService } from '../../../_services/principal.service';

interface DomainSelectorSettings {
    domainId?: string;
}

/** Kind of the current user in relation to a domain. */
export type DomainUserKind = 'superuser' | DomainUserRole;

// An object that combines domain, user, and IdP data
export class DomainMeta {

    /** Kind of the current user in relation to the domain. */
    readonly userKind?: DomainUserKind;

    /** Whether the current user is allowed to manage the domain, i.e. it's a superuser or a domain owner. */
    readonly canManageDomain: boolean;

    /** Whether the current user is allowed to moderate the domain, i.e. it's a superuser, domain owner, or domain moderator. */
    readonly canModerateDomain: boolean;

    constructor(
        /** Selected domain. */
        readonly domain?: Domain,
        /** Domain user corresponding to the currently authenticated principal. */
        readonly domainUser?: DomainUser,
        /** Domain dynamic configuration. */
        readonly config?: DynamicConfig,
        /** List of federated IdP IDs enabled for the domain. */
        readonly federatedIdpIds?: string[],
        /** List of extensions enabled for the domain. */
        readonly extensions?: DomainExtension[],
        /** Domain attributes (superuser only). */
        readonly attributes?: Record<string, string>,
        /** Authenticated principal, if any. */
        readonly principal?: Principal,
        /** Timestamp of the last time the principal was updated (fetched or reset). */
        readonly principalUpdated?: number,
    ) {
        // Calculate additional properties
        this.userKind = principal?.isSuperuser ? 'superuser' : domainUser?.role;
        this.canManageDomain = !!(domain && (this.userKind === 'superuser' || this.userKind === DomainUserRole.Owner));
        this.canModerateDomain = this.canManageDomain || this.userKind === DomainUserRole.Moderator;
    }
}

@Injectable()
export class DomainSelectorService {

    private readonly principalSvc = inject(PrincipalService);
    private readonly api = inject(ApiGeneralService);
    private readonly localSettingSvc = inject(LocalSettingService);
    private readonly injector = inject(Injector);

    /** Current domain/user metadata resource. */
    private readonly rsDomainMeta = rxResource({
        params: () => this.principalSvc.isAuthenticated() ? ({principal: this.principalSvc.principal()!, id: this.domainId()}) : undefined,
        stream: ({params}) => this.fetchDomain(params.principal, params.id),
    });

    /** ID of the currently selected domain. */
    readonly domainId = signal<string | undefined>(
        this.localSettingSvc.restoreValue<DomainSelectorSettings>('domainSelector')?.domainId);

    /** The current domain/user metadata as a signal. */
    readonly domainMeta = computed<DomainMeta>(() => this.rsDomainMeta.hasValue() ? this.rsDomainMeta.value() : new DomainMeta());

    /** The current domain as a signal. */
    readonly domain = computed<Domain | undefined>(() => this.domainMeta().domain);

    /** Domain loading status. */
    readonly domainLoading = this.rsDomainMeta.isLoading;

    constructor() {
        // Store the last used domainId
        effect(() =>
            this.domain() &&
            this.localSettingSvc.storeValue<DomainSelectorSettings>('domainSelector', {domainId: this.domain()?.id}));
    }

    get metaAsync(): Promise<DomainMeta> {
        return new Promise((resolve, reject) => {
            const ref = effect(
                () => {
                    switch (this.rsDomainMeta.status()) {
                        // Reject if errored
                        case 'error':
                            reject(this.rsDomainMeta.error());
                            break;

                        // Resolve if the value is available
                        case 'resolved':
                        case 'local':
                            resolve(this.rsDomainMeta.value()!);
                            break;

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
     * Reload the currently selected domain, if any.
     */
    reload() {
        this.rsDomainMeta.reload();
    }

    /**
     * Fetch domain data from the server, if possible, and return an observable for its DomainMeta instance, or an empty
     * one.
     */
    private fetchDomain(principal: Principal, id?: string): Observable<DomainMeta> {
        const o: Observable<DomainGet200Response | undefined> = id ? this.api.domainGet(id) : of(undefined);
        return o.pipe(
            map(r => new DomainMeta(
                r?.domain,
                r?.domainUser,
                r?.configuration ? new DynamicConfig(r.configuration) : undefined,
                r?.federatedIdpIds,
                r?.extensions,
                Utils.sortByKey(r?.attributes) as Record<string, string> | undefined,
                principal,
                this.principalSvc.updatedTime())));
    }
}
