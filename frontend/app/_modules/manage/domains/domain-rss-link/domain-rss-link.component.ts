import { Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCopy } from '@fortawesome/free-solid-svg-icons';
import { NgbTooltip } from '@ng-bootstrap/ng-bootstrap';
import { CopyTextDirective } from '../../../tools/_directives/copy-text.directive';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { ConfigService } from '../../../../_services/config.service';
import { DomainConfigItemKey } from '../../../../_models/config';
import { Utils } from '../../../../_utils/utils';
import { environment } from '../../../../../environments/environment';
import { ExternalLinkDirective } from '../../../tools/_directives/external-link.directive';
import { PrincipalService } from '../../../../_services/principal.service';

type UserFilterKind = 'all' | 'author' | 'replies';

@Component({
    selector: 'app-domain-rss-link',
    templateUrl: './domain-rss-link.component.html',
    imports: [
        CopyTextDirective,
        FaIconComponent,
        NgbTooltip,
        ExternalLinkDirective,
        FormField,
    ],
})
export class DomainRssLinkComponent {

    private readonly baseUrl = inject(ConfigService).staticConfig.baseUrl;

    /** Optional domain page ID to include in the filter. */
    readonly pageId = input<string>();

    /** Domain/user metadata. */
    readonly domainMeta = inject(DomainSelectorService).domainMeta;

    /** Currently authenticated principal. */
    readonly principal = inject(PrincipalService).principal;

    readonly domainRssLinkModel = signal({userFilter: 'all' as UserFilterKind});

    readonly domainRssLinkForm = form(this.domainRssLinkModel);

    // Icons
    readonly faCopy = faCopy;

    /** RSS feed URL. */
    readonly rssUrl = computed<string>(() => {
        const meta = this.domainMeta();

        // Return an empty string if no selected domain or RSS isn't enabled
        if (!meta.domain?.id || !meta.config?.get(DomainConfigItemKey.enableRss).val) {
            return '';
        }

        // Construct feed parameters
        const up = new URLSearchParams({domain: meta.domain.id});

        // Page ID
        const pageId = this.pageId();
        if (pageId) {
            up.set('page', pageId);
        }

        // User ID
        const userId = this.principal()?.id;
        if (userId) {
            switch (this.domainRssLinkModel().userFilter) {
                case 'author':
                    up.set('author', userId);
                    break;

                // Reply-to user ID
                case 'replies':
                    up.set('replyToUser', userId);
                    break;
            }
        }

        // Construct the complete feed URL
        return Utils.joinUrl(this.baseUrl, environment.apiBasePath, 'rss/comments') +
            '?' +
            up.toString();
    });
}
