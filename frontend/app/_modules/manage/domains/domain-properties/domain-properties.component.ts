import { Component, computed, inject } from '@angular/core';
import { DecimalPipe, KeyValuePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faEdit, faTicket } from '@fortawesome/free-solid-svg-icons';
import { UntilDestroy } from '@ngneat/until-destroy';
import { DomainExtension, FederatedIdentityProvider } from '../../../../../generated-api';
import { ConfigService } from '../../../../_services/config.service';
import { Paths } from '../../../../_utils/consts';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { DomainBadgeComponent } from '../../badges/domain-badge/domain-badge.component';
import { DomainInstallComponent } from './domain-install/domain-install.component';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { ExternalLinkDirective } from '../../../tools/_directives/external-link.directive';
import { CheckmarkComponent } from '../../../tools/checkmark/checkmark.component';
import { CommentSortPipe } from '../../_pipes/comment-sort.pipe';
import { DynConfigSectionNamePipe } from '../../_pipes/dyn-config-section-name.pipe';
import { DynConfigItemNamePipe } from '../../_pipes/dyn-config-item-name.pipe';
import { DynConfigItemValueComponent } from '../../dyn-config-item-value/dyn-config-item-value.component';
import { InfoIconComponent } from '../../../tools/info-icon/info-icon.component';
import { IdentityProviderIconComponent } from '../../../tools/identity-provider-icon/identity-provider-icon.component';
import { ModeratorNotifyPolicyPipe } from '../../_pipes/moderator-notify-policy.pipe';
import { DatetimePipe } from '../../_pipes/datetime.pipe';
import { AttributeTableComponent } from '../../attribute-table/attribute-table.component';
import { NoDataComponent } from '../../../tools/no-data/no-data.component';
import { DomainRssLinkComponent } from '../domain-rss-link/domain-rss-link.component';
import { CopyTextDirective } from '../../../tools/_directives/copy-text.directive';
import { resValue } from '../../../../_utils/resource';

@UntilDestroy()
@Component({
    selector: 'app-domain-properties',
    templateUrl: './domain-properties.component.html',
    imports: [
        DomainBadgeComponent,
        DomainInstallComponent,
        SpinnerDirective,
        RouterLink,
        FaIconComponent,
        ExternalLinkDirective,
        CheckmarkComponent,
        CommentSortPipe,
        KeyValuePipe,
        DynConfigSectionNamePipe,
        DynConfigItemNamePipe,
        DynConfigItemValueComponent,
        InfoIconComponent,
        IdentityProviderIconComponent,
        ModeratorNotifyPolicyPipe,
        DatetimePipe,
        DecimalPipe,
        AttributeTableComponent,
        NoDataComponent,
        DomainRssLinkComponent,
        CopyTextDirective,
    ],
})
export class DomainPropertiesComponent {

    private readonly cfgSvc            = inject(ConfigService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMeta;

    /** Whether any specific moderator approval policy is in place. */
    readonly hasApprovalPolicy = computed<boolean>(() => {
        const d = this.domainMeta().domain;
        return !!d && !!(
            d.modAnonymous ||
            d.modAuthenticated ||
            d.modNumComments ||
            d.modUserAgeDays ||
            d.modImages ||
            d.modLinks);
    });

    /** List of federated identity providers configured in the domain. */
    readonly fedIdps = computed<FederatedIdentityProvider[] | undefined>(() => {
        // Only keep those federated identity providers available globally
        const domainIdpIds = this.domainMeta().federatedIdpIds;
        return this.cfgSvc.staticConfig.federatedIdps?.filter(idp => domainIdpIds?.includes(idp.id));
    });

    /** Enabled domain extensions. */
    readonly extensions = computed<DomainExtension[] | undefined>(() => {
        // Only keep those extensions available globally
        const domainExts = this.domainMeta().extensions;
        return resValue(this.cfgSvc.rsExtensions)?.filter(ex => domainExts?.some(me => me.id === ex.id));
    });

    readonly domainLoading = this.domainSelectorSvc.domainLoading;
    readonly Paths = Paths;

    // Icons
    readonly faEdit   = faEdit;
    readonly faTicket = faTicket;
}
