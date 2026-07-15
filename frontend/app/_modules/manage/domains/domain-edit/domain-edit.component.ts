import { Component, computed, inject, linkedSignal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FieldTree, form, FormRoot, hidden, max, maxLength, min, minLength, required } from '@angular/forms/signals';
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
        ReactiveFormsModule,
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

    /** Domain edit model. */
    readonly domainEditModel = linkedSignal<DomainEditModel>(() => {
        // Convert all available extensions to an ID-indexed map, with all extensions disabled by default
        const extensions = resValue(this.rsExtensions, []).reduce(
            (map, ex) => map.set(ex.id, {enabled: false, config: ex.config ?? ''}),
            new Map<string, ConfiguredDomainExtension>());

        // Start from scratch unless cloning or editing
        const meta = this.isClean ? undefined : this.domainSelectorSvc.domainMeta();
        const d = meta?.domain;
        if (!d) {
            return {
                general:    DEFAULT_DOMAIN_EDIT_GENERAL_MODEL,
                // Enable all available IdPs by default
                auth:       {...DEFAULT_DOMAIN_EDIT_AUTH_MODEL, fedIdps: new Set(this.federatedIdps.map(idp => idp.id))},
                moderation: DEFAULT_DOMAIN_EDIT_MODERATION_MODEL,
                extensions,
            };
        }

        // Enable and reconfigure extensions configured for the domain
        if (extensions) {
            meta.extensions?.forEach(ex => extensions.set(ex.id, {enabled: true, config: ex.config ?? ''}));
        }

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
                fedIdps:   new Set(this.federatedIdps.filter(idp => meta.federatedIdpIds?.includes(idp.id)).map(idp => idp.id)),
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
        },
        {submission: {action: f => this.submit(f)}});

    /** Domain config being edited. */
    config?: DynamicConfig;

    /** Enabled domain extensions. */
    readonly rsExtensions = this.cfgSvc.rsExtensions;

    readonly Paths = Paths;
    readonly saving  = processingStatus();

    /** Number of authentication methods enabled. */
    readonly numAuths = computed<number>(() => {
        const v = this.domainEditForm.auth().value();
        return (v.anonymous ? 1 : 0) +
            (v.local     ? 1 : 0) +
            (v.sso       ? 1 : 0) +
            v.fedIdps.size;
    });

    /** Number of enabled extensions. */
    readonly numExtensions = computed<number>(() => Array.from(this.domainEditForm.extensions().value().values()).filter(e => e.enabled).length);

    // Icons
    readonly faExclamationTriangle = faExclamationTriangle;

    /**
     * Create the main form and initialise its value.
     * @param fb Form builder instance.
     * @param isNew Whether the form is being created for adding a new domain, rather than editing an existing one.
     * @param federatedIdps Federated IdPs configured on the current instance.
     * @param dynConfig Dynamic domain config for the domain being edited.
     * @param extensions Enabled domain extensions.
     * @param meta Current domain metadata, only when cloning an existing domain, otherwise undefined.
     * @private
     */
/*!!!

       private static createForm(fb: NonNullableFormBuilder, isNew: boolean, federatedIdps: FederatedIdentityProvider[] | undefined, dynConfig: DynamicConfig, extensions: DomainExtension[], meta?: DomainMeta): FormGroup {
        // First, create a form
        const f = fb.group({
            general: fb.group({
                isHttps:     true,
                host:        [
                    {value: '', disabled: !isNew}, // Host can't be changed for an existing domain
                    [Validators.required, Validators.minLength(1), Validators.maxLength(259), XtraValidators.host],
                ],
                name:        ['', [Validators.maxLength(255)]],
                defaultSort: CommentSort.Td as CommentSort,
            }),
            auth: fb.group({
                anonymous: false,
                local:     true,
                sso:       false,
                ssoUrl:    [
                    {value: '', disabled: true},
                    // Only allow insecure URL if the app itself runs on an HTTP host
                    [Validators.required, XtraValidators.url(window.location.protocol === 'https:')],
                ],
                ssoNonInt: false,
                fedIdps:   fb.array(Array(federatedIdps?.length).fill(true)), // Enable all by default
            }),
            mod: fb.group({
                anonymous:     true,
                authenticated: false,
                numCommentsOn: false,
                numComments:   [{value: 3, disabled: true}, [Validators.required, Validators.min(1), Validators.max(999)]],
                userAgeDaysOn: false,
                userAgeDays:   [{value: 7, disabled: true}, [Validators.required, Validators.min(1), Validators.max(999)]],
                images:        true,
                links:         true,
                notifyPolicy:  DomainModNotifyPolicy.Pending as DomainModNotifyPolicy,
            }),
            extensions: this.createExtensionsFormGroup(fb, extensions),
            config: fb.group({}),
        });

        // SSO URL is only relevant when SSO auth is enabled
        f.controls.auth.controls.sso.valueChanges.subscribe(b =>
            Utils.enableControls(b, f.controls.auth.controls.ssoUrl, f.controls.auth.controls.ssoNonInt));

        // Disable numeric controls when the corresponding checkbox is off
        f.controls.mod.controls.numCommentsOn.valueChanges.subscribe(b => Utils.enableControls(b, f.controls.mod.controls.numComments));
        f.controls.mod.controls.userAgeDaysOn.valueChanges.subscribe(b => Utils.enableControls(b, f.controls.mod.controls.userAgeDays));

        // Extensions: disable the config control when the extension is disabled
        extensions.forEach((_, idx) =>
            f.get(`extensions.${idx}.enabled`)!.valueChanges.subscribe(b => Utils.enableControls(b, f.get(`extensions.${idx}.config`)!)));

        // If not creating from scratch, but cloning the current domain: prefill form values from it
        if (meta?.domain) {
            const d = meta.domain;
            f.patchValue({
                general: {
                    isHttps:     d.isHttps,
                    host:        d.host,
                    name:        d.name,
                    defaultSort: d.defaultSort,
                },
                auth: {
                    anonymous: d.authAnonymous,
                    local:     d.authLocal,
                    sso:       d.authSso,
                    ssoUrl:    d.ssoUrl,
                    ssoNonInt: d.ssoNonInteractive,
                    fedIdps:   federatedIdps?.map(idp => !!meta.federatedIdpIds?.includes(idp.id)),
                },
                mod: {
                    anonymous:     d.modAnonymous,
                    authenticated: d.modAuthenticated,
                    numCommentsOn: !!d.modNumComments,
                    numComments:   d.modNumComments || 3,
                    userAgeDaysOn: !!d.modUserAgeDays,
                    userAgeDays:   d.modUserAgeDays || 7,
                    images:        d.modImages,
                    links:         d.modLinks,
                    notifyPolicy:  d.modNotifyPolicy,
                }
            });

            // Update enabled extension controls
            extensions
                // Collect {index, extension} pairs for each known extension
                ?.map((cfgEx, idx) => ({idx, ex: meta.extensions?.find(e => e.id === cfgEx.id)}))
                // Filter out disabled extensions
                .filter(el => el.ex)
                // Update the extension group
                .forEach(el => {
                    const group = f.get(`extensions.${el.idx}`) as FormGroup<{enabled: AbstractControl<boolean>; config: AbstractControl<string>}>;
                    group.controls.enabled.setValue(true);
                    group.controls.config.setValue(el.ex!.config ?? '');
                    group.controls.config.enable();
                });
        }

        // Create form subgroups for the config
        // Create subgroups per section in the config form group, with the section key as group name
        const cfgGroup = f.controls.config;
        Object.keys(dynConfig.bySection).forEach(s => cfgGroup.addControl(s, fb.group({}), {emitEvent: false}));
        return f;
    }

    private static createExtensionsFormGroup(fb: NonNullableFormBuilder, extensions: DomainExtension[]): FormGroup {
        return fb.group(
            extensions.reduce(
                (acc, ex, idx) => {
                    // Create a subgroup per extension, with its index as subgroup name
                    acc[String(idx)] = fb.group({
                        // Disabled by default
                        enabled: false,
                        // Config defaults to the extension default
                        config:  [{value: ex.config, disabled: true}, [Validators.maxLength(4096)]],
                    });
                    return acc;
                },
                {} as any) ?? {});
    }
*/
    constructor() {
//!!!        // Create the edit form once all data is available
//!!!        const fb = inject(FormBuilder).nonNullable;
//!!!        const ref = effect(() => {
//!!!            // Make sure all the required data is there
//!!!            const dynConfig = this.cfgSvc.dynamicConfig();
//!!!            const meta = this.isClean ? undefined : this.domainSelectorSvc.domainMeta();
//!!!            if (!dynConfig || !this.rsExtensions.hasValue() || (!this.isClean && !meta)) {
//!!!                return;
//!!!            }
//!!!
//!!!            // Use a cloned domain config as the starting config, if any, otherwise vanilla domain defaults
//!!!            this.config = meta?.config?.clone() ?? dynConfig.toDomainDefaults();
//!!!
//!!!            // Create and prefill the initial form
//!!!            this.form = DomainEditComponent.createForm(
//!!!                fb,
//!!!                this.isNew,
//!!!                this.federatedIdps,
//!!!                dynConfig,
//!!!                this.rsExtensions.value() ?? [],
//!!!                meta);
//!!!
//!!!            // We need to call this, otherwise the newly created form doesn't get detected.
//!!!            // TODO get rid of this
//!!!            this.changeDetectorRef.markForCheck();
//!!!
//!!!            // Only run this once
//!!!            ref.destroy();
//!!!        });
    }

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
        const configuration = this.config?.items.map(i => ({key: i.key, value: i.value}));

        // Collect IDs of enabled IdPs
        const federatedIdpIds = Array.from(vals.auth.fedIdps);

        // Collect {id, config} of enabled extensions
        const extensions: DomainExtension[] = Array.from(vals.extensions.entries())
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
