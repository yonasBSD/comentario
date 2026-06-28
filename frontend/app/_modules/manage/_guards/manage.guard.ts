import { ActivatedRouteSnapshot, CanActivateFn, Router, UrlTree } from '@angular/router';
import { inject, Service } from '@angular/core';
import { DomainSelectorService } from '../_services/domain-selector.service';
import { Paths } from '../../../_utils/consts';
import { PrincipalService } from '../../../_services/principal.service';

/**
 * Guard class for verifying access to managed objects.
 */
@Service({autoProvided: false})
export class ManageGuard {

    private readonly router = inject(Router);
    private readonly principalSvc = inject(PrincipalService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);

    static readonly selectDomain:       CanActivateFn = (route) => inject(ManageGuard).selectDomain(route);
    static readonly isDomainSelected:   CanActivateFn = () => inject(ManageGuard).isDomainSelected();
    static readonly canModerateDomain:  CanActivateFn = () => inject(ManageGuard).canModerateDomain();
    static readonly canManageDomain:    CanActivateFn = () => inject(ManageGuard).canManageDomain();
    static readonly canManageDomainSso: CanActivateFn = () => inject(ManageGuard).canManageDomainSso();
    static readonly isSuper:            CanActivateFn = () => inject(ManageGuard).isSuper();
    static readonly isLocal:            CanActivateFn = () => inject(ManageGuard).isLocal();

    /**
     * Try to select the domain given in the ID route parameter and return either true, or the domain manager route.
     */
    async selectDomain(route: ActivatedRouteSnapshot): Promise<boolean | UrlTree> {
        this.domainSelectorSvc.selectDomainId(route.paramMap.get('domainId') || undefined);
        return await this.isDomainSelected();
    }

    /**
     * Check if there's a selected domain and return either true, or the domain manager route.
     */
    async isDomainSelected(): Promise<boolean | UrlTree> {
        const meta = await this.domainSelectorSvc.metaAsync;
        return !!meta.domain || this.router.parseUrl(Paths.manage.domains);
    }

    /**
     * Check if there's a selected domain and the current user is allowed to moderate it, and return either true, or the
     * domain manager route.
     */
    async canModerateDomain(): Promise<boolean | UrlTree> {
        const meta = await this.domainSelectorSvc.metaAsync;
        return meta.canModerateDomain || this.router.parseUrl(Paths.manage.domains);
    }

    /**
     * Check if there's a selected domain and the current user is allowed to manage it, and return either true, or the
     * domain manager route.
     */
    async canManageDomain(): Promise<boolean | UrlTree> {
        const meta = await this.domainSelectorSvc.metaAsync;
        return meta.canManageDomain || this.router.parseUrl(Paths.manage.domains);
    }

    /**
     * Check if there's a selected domain, it has SSO enabled, and the current user is allowed to manage it, and return
     * either true, or the domain properties/manager route.
     */
    async canManageDomainSso(): Promise<boolean | UrlTree> {
        const meta = await this.domainSelectorSvc.metaAsync;
        return meta.canManageDomain && meta.domain?.authSso ||
            this.router.parseUrl(meta.domain ? `${Paths.manage.domains}/${meta.domain.id}` : Paths.manage.domains);
    }

    /**
     * Check if the current user is a superuser, and return either true, or the dashboard route.
     */
    async isSuper(): Promise<boolean | UrlTree> {
        const p = await this.principalSvc.principalAsync;
        return p?.isSuperuser || this.router.parseUrl(Paths.manage.dashboard);
    }

    /**
     * Check if the current user is a locally authenticated one, and return either true, or the profile route.
     */
    async isLocal(): Promise<boolean | UrlTree> {
        const p = await this.principalSvc.principalAsync;
        return p?.isLocal || this.router.parseUrl(Paths.manage.account.profile);
    }
}
