import { Component, computed, inject, linkedSignal } from '@angular/core';
import { applyEach, FieldTree, form, FormRoot, hidden, max, maxLength, min, minLength, readonly, required } from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import { ApiGeneralService, Domain, DomainExtension, DomainExtensionId } from '../../../../../generated-api';
import { Paths } from '../../../../_utils/consts';
import { ConfigService } from '../../../../_services/config.service';
import { processingStatus } from '../../../../_utils/processing-status';
import { ToastService } from '../../../../_services/toast.service';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { DynamicConfig } from '../../../../_models/config';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { DomainEditGeneralComponent } from './domain-edit-general/domain-edit-general.component';
import { DomainEditAuthComponent } from './domain-edit-auth/domain-edit-auth.component';
import { DomainEventService } from '../../_services/domain-event.service';
import { ConfiguredDomainExtension, DEFAULT_DOMAIN_EDIT_AUTH_MODEL, DEFAULT_DOMAIN_EDIT_GENERAL_MODEL, DEFAULT_DOMAIN_EDIT_MODERATION_MODEL, DomainEditModel } from './domain-edit-model';
import { SubmitFormDirective } from '../../../tools/_directives/submit-form.directive';
import { Schemas } from '../../../../_utils/schemas';
import { DomainEditModerationComponent } from './domain-edit-moderation/domain-edit-moderation.component';
import { resValue } from '../../../../_utils/resource';
import { DomainEditExtensionsComponent } from './domain-edit-extensions/domain-edit-extensions.component';

@Component({
    selector: 'app-domain-edit',
    templateUrl: './domain-edit.component.html',
    imports: [
        NgbNavModule,
        SpinnerDirective,
        DomainEditGeneralComponent,
        FaIconComponent,
        DomainEditAuthComponent,
        RouterLink,
        FormRoot,
        SubmitFormDirective,
        DomainEditModerationComponent,
        DomainEditExtensionsComponent,
    ],
})
export class DomainEditComponent {

    private readonly route             = inject(ActivatedRoute);
    private readonly router            = inject(Router);
    private readonly api               = inject(ApiGeneralService);
    private readonly cfgSvc            = inject(ConfigService);
    private readonly toastSvc          = inject(ToastService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly domainEventSvc    = inject(DomainEventService);

    /** Whether the page is about creating a new instance (rather than editing an existing one). */
    readonly isNew = !!this.route.snapshot.data.new;

    /** Whether the domain is being created from scratch (as opposed to being cloned from the current one). */
    readonly isClean = !!this.route.snapshot.data.clean;

    /** Federated IdPs configured on the current instance. */
    readonly federatedIdps = this.cfgSvc.staticConfig.federatedIdps ?? [];

    /** Domain configuration. */
    readonly domainConfig = linkedSignal(() =>
        this.isClean ?
            // Starting from scratch: use vanilla domain defaults
            this.cfgSvc.dynamicConfig().toDomainDefaults() :
            // Or otherwise make a clone of the domain config
            this.domainSelectorSvc.domainMeta().config?.clone() ?? new DynamicConfig());

    /** Domain edit model. */
    readonly domainEditModel = linkedSignal<DomainEditModel>(() => {
        // Convert all available federated identity providers into an ID-indexed object, enabling all by default
        const federatedIdps = this.federatedIdps.reduce(
            (rec, idp) => {
                rec[idp.id] = true;
                return rec;
            },
            {} as Record<string, boolean>);

        // Convert all available extensions to an ID-indexed object, with all extensions disabled by default
        const extensions = resValue(this.rsExtensions, []).reduce(
            (rec, ex) => {
                rec[ex.id] = {enabled: false, config: ex.config ?? ''};
                return rec;
            },
            {} as Record<string, ConfiguredDomainExtension>);

        // Convert domain config into a model
        const config = this.domainConfig().toModel();

        // Start from scratch unless cloning or editing
        const meta = this.isClean ? undefined : this.domainSelectorSvc.domainMeta();
        const d = meta?.domain;
        if (!d) {
            return {
                general:    DEFAULT_DOMAIN_EDIT_GENERAL_MODEL,
                auth:       {...DEFAULT_DOMAIN_EDIT_AUTH_MODEL, federatedIdps},
                moderation: DEFAULT_DOMAIN_EDIT_MODERATION_MODEL,
                extensions,
                config,
            };
        }

        // Disable federated IdPs that are turned off on the domain
        Object.keys(federatedIdps).filter(id => !meta.federatedIdpIds?.includes(id)).forEach(id => federatedIdps[id] = false);

        // Enable and reconfigure extensions configured for the domain
        meta.extensions?.forEach(ex => extensions[ex.id] = {enabled: true, config: ex.config ?? ''});

        // Initialise the data model from the current domain
        return {
            general: {
                isHttps:     d.isHttps,
                host:        d.host,
                name:        d.name ?? '',
                defaultSort: d.defaultSort ?? DEFAULT_DOMAIN_EDIT_GENERAL_MODEL.defaultSort,
            },
            auth: {
                anonymous: !!d.authAnonymous,
                local:     !!d.authLocal,
                sso:       !!d.authSso,
                ssoUrl:    d.ssoUrl ?? '',
                ssoNonInt: !!d.ssoNonInteractive,
                federatedIdps,
            },
            moderation: {
                anonymous:     !!d.modAnonymous,
                authenticated: !!d.modAuthenticated,
                numCommentsOn: !!d.modNumComments,
                numComments:   d.modNumComments || 3,
                userAgeDaysOn: !!d.modUserAgeDays,
                userAgeDays:   d.modUserAgeDays || 7,
                images:        !!d.modImages,
                links:         !!d.modLinks,
                notifyPolicy:  d.modNotifyPolicy ?? DEFAULT_DOMAIN_EDIT_MODERATION_MODEL.notifyPolicy,
            },
            extensions,
            config,
        };
    });

    /** Domain edit form. */
    readonly domainEditForm = form(
        this.domainEditModel,
        path => {
            // General
            // -- Host
            required(path.general.host);
            minLength(path.general.host, 1);
            maxLength(path.general.host, 259);
            Schemas.host(path.general.host);
            readonly(path.general.host, {when: () => !this.isNew});
            // -- Name
            maxLength(path.general.name, 255);
            // -- Default sort
            required(path.general.defaultSort);

            // Auth
            // -- SSO URL
            required(path.auth.ssoUrl);
            Schemas.url(path.auth.ssoUrl, location.protocol === 'https:'); // Only allow insecure URL if the app itself runs on an HTTP host
            hidden(path.auth.ssoUrl, {when: ({valueOf}) => !valueOf(path.auth.sso)});
            // -- SSO non-interactive
            hidden(path.auth.ssoNonInt, {when: ({valueOf}) => !valueOf(path.auth.sso)});

            // Moderation
            // -- numComments
            required(path.moderation.numComments);
            min(path.moderation.numComments, 1);
            max(path.moderation.numComments, 999);
            hidden(path.moderation.numComments, {when: ({valueOf}) => !valueOf(path.moderation.numCommentsOn)});
            // -- userAgeDays
            required(path.moderation.userAgeDays);
            min(path.moderation.userAgeDays, 1);
            max(path.moderation.userAgeDays, 999);
            hidden(path.moderation.userAgeDays, {when: ({valueOf}) => !valueOf(path.moderation.userAgeDaysOn)});

            // Extensions
            applyEach(path.extensions, ext => {
                maxLength(ext.config, 4096);
                hidden(ext.config, {when: ({valueOf}) => !valueOf(ext.enabled)});
            });

            // Config
            this.domainConfig().buildSchema()(path.config);
        },
        {submission: {action: f => this.submit(f)}});

    /** Enabled domain extensions. */
    readonly rsExtensions = this.cfgSvc.rsExtensions;

    readonly Paths = Paths;
    readonly saving = processingStatus();

    /** Number of authentication methods enabled. */
    readonly numAuths = computed<number>(() => {
        const v = this.domainEditForm.auth().value();
        return (v.anonymous ? 1 : 0) +
            (v.local     ? 1 : 0) +
            (v.sso       ? 1 : 0) +
            Object.values(v.federatedIdps).filter(Boolean).length;
    });

    /** Number of enabled extensions. */
    readonly numExtensions = computed<number>(() => Object.values(this.domainEditForm.extensions().value()).filter(e => e.enabled).length);

    // Icons
    readonly faExclamationTriangle = faExclamationTriangle;

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.domainEditModel>>) {
        // Prepare a domain DTO
        const curDomain = this.domainSelectorSvc.domain();
        const vals = form().value();
        const domain: Domain = {
            // General
            isHttps:           vals.general.isHttps,
            host:              vals.general.host,
            name:              vals.general.name,
            defaultSort:       vals.general.defaultSort,
            // Auth
            authAnonymous:     vals.auth.anonymous,
            authLocal:         vals.auth.local,
            authSso:           vals.auth.sso,
            ssoUrl:            vals.auth.sso ? vals.auth.ssoUrl : '',
            ssoNonInteractive: vals.auth.ssoNonInt,
            // Moderation
            modAnonymous:      vals.moderation.anonymous,
            modAuthenticated:  vals.moderation.authenticated,
            modNumComments:    vals.moderation.numCommentsOn ? vals.moderation.numComments : 0,
            modUserAgeDays:    vals.moderation.userAgeDaysOn ? vals.moderation.userAgeDays : 0,
            modImages:         vals.moderation.images,
            modLinks:          vals.moderation.links,
            modNotifyPolicy:   vals.moderation.notifyPolicy,
        };

        // Prepare config, keeping only key and value from each item (other fields are readonly and shouldn't be
        // included)
        this.domainConfig().updateFromModel(vals.config);
        const configuration = this.domainConfig().items.map(i => ({key: i.key, value: i.value}));

        // Collect IDs of enabled IdPs
        const federatedIdpIds = Object.entries(vals.auth.federatedIdps).filter(([, enabled]) => enabled).map(([id]) => id);

        // Collect {id, config} of enabled extensions
        const extensions: DomainExtension[] = Object.entries(vals.extensions)
            .filter(([, ex]) => ex.enabled)
            .map(([id, ex]) => ({id: id as DomainExtensionId, config: ex.config}));

        // Run creation/updating with the API
        const newDomain = await this.saving.asPromise(
            this.isNew ?
                this.api.domainNew({domain, configuration, federatedIdpIds, extensions}) :
                this.api.domainUpdate(curDomain!.id!, {domain, configuration, federatedIdpIds, extensions}));

        // Add a success toast
        this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});

        // Reload the current domain
        this.domainSelectorSvc.reload();

        // Emit a domain event
        this.domainEventSvc.events.next({kind: this.isNew ? 'create' : 'update', domain});

        // Navigate to the edited/created domain
        await this.router.navigate([Paths.manage.domains, newDomain.id]);
    }
}
