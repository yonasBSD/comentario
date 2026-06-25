import { effect, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { BehaviorSubject, Observable, of, switchMap, throwError } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { UntilDestroy } from '@ngneat/until-destroy';
import { ApiGeneralService, Domain, DomainExtension, DomainGet200Response, DomainUser, DomainUserRole, Principal } from '../../../../generated-api';
import { LocalSettingService } from '../../../_services/local-setting.service';
import { processingStatus } from '../../../_utils/processing-status';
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

@UntilDestroy()
@Injectable()
export class DomainSelectorService {

    private readonly principalSvc = inject(PrincipalService);
    private readonly api = inject(ApiGeneralService);
    private readonly localSettingSvc = inject(LocalSettingService);

    private readonly domainMeta$ = new BehaviorSubject<DomainMeta | undefined>(undefined);

    /** Domain loading status. */
    readonly domainLoading = processingStatus();

    /** ID of the currently selected domain. */
    readonly domainId = signal<string | undefined>(
        this.localSettingSvc.restoreValue<DomainSelectorSettings>('domainSelector')?.domainId);

    /** Current domain/user metadata resource. */
    readonly rsDomainMeta = rxResource({
        params: () => ({principal: this.principalSvc.principal(), id: this.domainId()}),
        stream: ({params}) => this.fetchDomain(params.principal, params.id),
    });

    /** The current domain/user metadata as a signal. */
    readonly domainMetaSignal = this.rsDomainMeta.value;

    constructor() {
        // Store the last used domainId
        effect(() =>
            this.rsDomainMeta.hasValue() &&
            this.localSettingSvc.storeValue<DomainSelectorSettings>('domainSelector', {domainId: this.rsDomainMeta.value().domain?.id}));
    }

    /**
     * Observable to get combined notifications about selected domain and/or current user changes.
     * @param requirePrincipal When true, the observable will error if the current user is not authenticated (important
     * for observables that trigger downstream HTTP requests, which can lead to principal updates after a 401 error and
     * thus to infinite loops). When false, emits meta.principal === undefined in that case.
     */
    domainMeta(requirePrincipal: boolean): Observable<DomainMeta> {
        return this.domainMeta$
            .pipe(
                // Withhold undefined (=indeterminate) values
                filter((meta): meta is DomainMeta => meta !== undefined),
                // Enforce the principal if needed
                switchMap(meta => requirePrincipal && !meta.principal ? throwError(() => new Error('Not authenticated')) : of(meta)));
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
    private fetchDomain(principal?: Principal, id?: string): Observable<DomainMeta> {
        const o: Observable<DomainGet200Response | undefined> = principal && id ? this.api.domainGet(id) : of(undefined);
        return o.pipe(
            this.domainLoading.processing(),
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
