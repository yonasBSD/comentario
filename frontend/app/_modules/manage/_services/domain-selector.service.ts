import { computed, effect, inject, Injector, Service, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpContext } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiGeneralService, Domain, DomainExtension, DomainGet200Response, DomainUser, DomainUserRole, Principal } from '../../../../generated-api';
import { LocalSettingService } from '../../../_services/local-setting.service';
import { DynamicConfig } from '../../../_models/config';
import { Utils } from '../../../_utils/utils';
import { PrincipalService } from '../../../_services/principal.service';
import { HTTP_ERROR_HANDLING } from '../../../_services/http-error-handler.interceptor';
import { resValue } from '../../../_utils/resource';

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
        /** Whether the current user is a superuser. */
        isSuperuser?: boolean,
    ) {
        // Calculate additional properties
        this.userKind = isSuperuser ? 'superuser' : domainUser?.role;
        this.canManageDomain = !!(domain && (this.userKind === 'superuser' || this.userKind === DomainUserRole.Owner));
        this.canModerateDomain = this.canManageDomain || this.userKind === DomainUserRole.Moderator;
    }
}

@Service({autoProvided: false})
export class DomainSelectorService {

    private readonly principalSvc = inject(PrincipalService);
    private readonly api = inject(ApiGeneralService);
    private readonly localSettingSvc = inject(LocalSettingService);
    private readonly injector = inject(Injector);

    /** ID of the currently selected domain. */
    private readonly domainId = signal<string | undefined>(
        this.localSettingSvc.restoreValue<DomainSelectorSettings>('domainSelector')?.domainId);

    /** Current domain/user metadata resource. */
    private readonly rsDomainMeta = rxResource({
        params: () => this.principalSvc.isAuthenticated() ? ({principal: this.principalSvc.principal()!, id: this.domainId()}) : undefined,
        stream: ({params}) => this.fetchDomain(params.principal, params.id),
    });

    /** The current domain/user metadata as a signal. */
    readonly domainMeta = computed<DomainMeta>(() => resValue(this.rsDomainMeta, new DomainMeta()));

    /** The current domain as a signal. */
    readonly domain = computed<Domain | undefined>(() => this.domainMeta().domain);

    /** Domain loading status. */
    readonly domainLoading = this.rsDomainMeta.isLoading;

    constructor() {
        // Store (or remove) the last used domainId
        effect(() => this.localSettingSvc.storeValue<DomainSelectorSettings>('domainSelector', {domainId: this.domain()?.id}));
    }

    /**
     * The last available domainMeta presented as a Promise, which will get resolved as soon as the status becomes
     * definite. Intended to be used solely in guards.
     */
    get metaAsync(): Promise<DomainMeta> {
        return new Promise(resolve => {
            const ref = effect(
                () => {
                    switch (this.rsDomainMeta.status()) {
                        // If errored, return an empty DomainMeta instead of rejecting: it allows to avoid handling
                        // async exceptions
                        case 'error':
                            resolve(new DomainMeta());
                            break;

                        // Resolve if the value is available
                        case 'resolved':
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
     * Set the currently selected domain by its ID. Calling this with a truthy value results in fetching the requested
     * domain data from the backend.
     * @param id ID of the domain to select, or undefined to deselect domain altogether.
     */
    selectDomainId(id: string | undefined) {
        this.domainId.set(id);
    }

    /**
     * Fetch domain data from the server, if possible, and return an observable for its DomainMeta instance, or an empty
     * one.
     */
    private fetchDomain(principal: Principal, id?: string): Observable<DomainMeta> {
        const o: Observable<DomainGet200Response | undefined> = id ?
            // Inhibit error handling while fetching domain to avoid error toasts while navigating (not perfect, but
            // will do for now)
            this.api.domainGet(id, undefined, undefined, {context: new HttpContext().set(HTTP_ERROR_HANDLING, false)}) :
            of(undefined);
        return o.pipe(
            map(r => new DomainMeta(
                r?.domain,
                r?.domainUser,
                r?.configuration ? new DynamicConfig(r.configuration) : undefined,
                r?.federatedIdpIds,
                r?.extensions,
                Utils.sortByKey(r?.attributes) as Record<string, string> | undefined,
                principal.isSuperuser)));
    }
}
