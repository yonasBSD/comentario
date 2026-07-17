import { Component, computed, inject, signal } from '@angular/core';
import { disabled, form, FormField, max, min } from '@angular/forms/signals';
import { UntilDestroy } from '@ngneat/until-destroy';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faChevronDown, faCopy, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { NgbCollapseModule, NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { Highlight } from 'ngx-highlightjs';
import { Utils } from '../../../../../_utils/utils';
import { ConfigService } from '../../../../../_services/config.service';
import { CopyTextDirective } from '../../../../tools/_directives/copy-text.directive';
import { InfoBlockComponent } from '../../../../tools/info-block/info-block.component';
import { InfoIconComponent } from '../../../../tools/info-icon/info-icon.component';
import { Schemas } from '../../../../../_utils/schemas';
import { ValidationErrorsDirective } from '../../../../tools/validation-errors/validation-errors.directive';

@UntilDestroy()
@Component({
    selector: 'app-domain-install',
    templateUrl: './domain-install.component.html',
    imports: [
        Highlight,
        CopyTextDirective,
        FaIconComponent,
        NgbCollapseModule,
        NgbTooltipModule,
        InfoBlockComponent,
        InfoIconComponent,
        FormField,
        ValidationErrorsDirective,
    ],
})
export class DomainInstallComponent {

    private readonly cfg = inject(ConfigService).staticConfig;

    /** Whether the snippet options section is collapsed. */
    readonly collapseSnippetOptions = signal(true);

    readonly domainInstallModel = signal({
        autoInit:              true,
        autoNonInteractiveSso: false,
        liveUpdate:            true,
        noFonts:               false,
        noCss:                 false,
        lang:                  '',
        cssOverride:           '',
        maxLevel:              10,
        pageId:                '',
        theme:                 '',
    });

    readonly domainInstallForm = form(this.domainInstallModel, path => {
        Schemas.url(path.cssOverride, false);
        min(path.maxLevel, 1);
        max(path.maxLevel, 99);
        // Disable CSS override URL if CSS is turned off entirely
        disabled(path.cssOverride, {when: ({valueOf}) => valueOf(path.noCss)});
        Schemas.pagePath(path.pageId, false);
    });

    /** HTML <comentario-comments> element attributes for the code snippet. */
    readonly commentAttrs = computed<string>(() => {
        // Don't bother if the form is invalid
        if (this.domainInstallForm().invalid()) {
            return '';
        }

        // Create an array of attribute definitions
        const a: string[] = [];
        const val = this.domainInstallModel();
        if (!val.autoInit) {
            a.push('auto-init="false"');
        }
        if (val.autoNonInteractiveSso) {
            a.push('auto-non-interactive-sso="true"');
        }
        if (!val.liveUpdate) {
            a.push('live-update="false"');
        }
        if (val.noFonts) {
            a.push('no-fonts="true"');
        }
        if (val.lang) {
            a.push(`lang="${val.lang}"`);
        }
        if (val.noCss) {
            a.push('css-override="false"');
        } else if (val.cssOverride) {
            a.push(`css-override="${Utils.escapeAttrValue(val.cssOverride)}"`);
        }
        if (val.maxLevel != null && val.maxLevel != 10) {
            a.push(`max-level="${val.maxLevel}"`);
        }
        if (val.pageId) {
            a.push(`page-id="${Utils.escapeAttrValue(val.pageId)}"`);
        }
        if (val.theme) {
            a.push(`theme="${val.theme}"`);
        }
        return a.length ? ' ' + a.join(' ') : '';
    });

    /** HTML installation code snippet. */
    readonly snippet = computed<string>(() =>
        `<script defer src="${Utils.joinUrl(this.cfg.baseUrl, 'comentario.js')}"></script>\n` +
        `<comentario-comments${this.commentAttrs()}></comentario-comments>`);

    readonly languages = this.cfg.uiLanguages;

    // Icons
    readonly faChevronDown         = faChevronDown;
    readonly faCopy                = faCopy;
    readonly faExclamationTriangle = faExclamationTriangle;
}
