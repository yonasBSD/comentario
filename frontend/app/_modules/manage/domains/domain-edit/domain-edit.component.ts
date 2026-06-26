import { ChangeDetectorRef, Component, effect, inject } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { NgbNavModule } from '@ng-bootstrap/ng-bootstrap';
import { ApiGeneralService, CommentSort, Domain, DomainExtension, DomainModNotifyPolicy, FederatedIdentityProvider } from '../../../../../generated-api';
import { Paths } from '../../../../_utils/consts';
import { ConfigService } from '../../../../_services/config.service';
import { processingStatus } from '../../../../_utils/processing-status';
import { ToastService } from '../../../../_services/toast.service';
import { Utils } from '../../../../_utils/utils';
import { DomainMeta, DomainSelectorService } from '../../_services/domain-selector.service';
import { XtraValidators } from '../../../../_utils/xtra-validators';
import { DynamicConfig } from '../../../../_models/config';
import { DomainEditExtensionsComponent } from './domain-edit-extensions/domain-edit-extensions.component';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { DomainEditGeneralComponent } from './domain-edit-general/domain-edit-general.component';
import { DomainEditAuthComponent } from './domain-edit-auth/domain-edit-auth.component';
import { DomainEditModerationComponent } from './domain-edit-moderation/domain-edit-moderation.component';
import { ValidatableDirective } from '../../../tools/_directives/validatable.directive';
import { DomainEventService } from '../../_services/domain-event.service';

interface ExtensionValue {
    enabled: boolean;
    config:  string;
}

@Component({
    selector: 'app-domain-edit',
    templateUrl: './domain-edit.component.html',
    imports: [
        ReactiveFormsModule,
        DomainEditExtensionsComponent,
        NgbNavModule,
        SpinnerDirective,
        DomainEditGeneralComponent,
        FaIconComponent,
        DomainEditAuthComponent,
        DomainEditModerationComponent,
        RouterLink,
        ValidatableDirective,
    ],
})
export class DomainEditComponent {

    private readonly changeDetectorRef = inject(ChangeDetectorRef);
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

    /** The edit form. */
    form?: FormGroup;

    /** Domain config being edited. */
    config?: DynamicConfig;

    /** Enabled domain extensions. */
    readonly rsExtensions = this.cfgSvc.rsExtensions;

    readonly Paths = Paths;
    readonly saving  = processingStatus();

    /** Federated IdPs configured on the current instance. */
    readonly federatedIdps = this.cfgSvc.staticConfig.federatedIdps;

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

    /**
     * Number of authentication methods enabled.
     */
    get numAuths(): number {
        const v = this.ctlGroupAuth?.value;
        return v ?
            (v.anonymous ? 1 : 0) +
            (v.local     ? 1 : 0) +
            (v.sso       ? 1 : 0) +
            (v.fedIdps?.filter((e: boolean) => e).length ?? 0) :
            0;
    }

    /**
     * Number of enabled extensions.
     */
    get numExtensions(): number {
        const v = this.form?.value?.extensions;
        return v ?
            (Object.values(v) as ExtensionValue[]).filter(e => e.enabled).length :
            0;
    }

    get ctlGroupConfig(): FormGroup {
        return this.form!.controls.config as FormGroup;
    }

    get ctlGroupGeneral(): FormGroup {
        return this.form!.controls.general as FormGroup;
    }

    get ctlGroupAuth(): FormGroup {
        return this.form!.controls.auth as FormGroup;
    }

    get ctlGroupMod(): FormGroup {
        return this.form!.controls.mod as FormGroup;
    }

    get ctlGroupExtensions(): FormGroup {
        return this.form!.controls.extensions as FormGroup;
    }

    constructor() {
        // Create the edit form once all data is available
        const fb = inject(FormBuilder).nonNullable;
        const ref = effect(() => {
            // Make sure all the required data is there
            const dynConfig = this.cfgSvc.dynamicConfig();
            const meta = this.isClean ? undefined : this.domainSelectorSvc.domainMeta();
            if (!dynConfig || !this.rsExtensions.hasValue() || (!this.isClean && !meta)) {
                return;
            }

            // Use a cloned domain config as the starting config, if any, otherwise vanilla domain defaults
            this.config = meta?.config?.clone() ?? dynConfig.toDomainDefaults();

            // Create and prefill the initial form
            this.form = DomainEditComponent.createForm(
                fb,
                this.isNew,
                this.federatedIdps,
                dynConfig,
                this.rsExtensions.value() ?? [],
                meta);

            // We need to call this, otherwise the newly created form doesn't get detected.
            // TODO get rid of this
            this.changeDetectorRef.markForCheck();

            // Only run this once
            ref.destroy();
        });
    }

    submit() {
        // Make sure the form has been initialised
        if (!this.form) {
            return;
        }

        // Mark all controls touched to display validation results
        this.form.markAllAsTouched();

        // Submit the form if it's valid
        const dom = this.domainSelectorSvc.domain();
        if (this.form.valid) {
            const vals = this.form.value;
            const domain: Domain = {
                // General
                isHttps:           !!vals.general.isHttps,
                host:              vals.general.host || dom!.host,
                name:              vals.general.name,
                defaultSort:       vals.general.defaultSort ?? CommentSort.Td,
                // Auth
                authAnonymous:     !!vals.auth.anonymous,
                authLocal:         !!vals.auth.local,
                authSso:           !!vals.auth.sso,
                ssoUrl:            vals.auth.ssoUrl ?? '',
                ssoNonInteractive: !!vals.auth.ssoNonInt,
                // Moderation
                modAnonymous:      !!vals.mod.anonymous,
                modAuthenticated:  !!vals.mod.authenticated,
                modNumComments:    vals.mod.numCommentsOn ? (vals.mod.numComments ?? 0) : 0,
                modUserAgeDays:    vals.mod.userAgeDaysOn ? (vals.mod.userAgeDays ?? 0) : 0,
                modImages:         !!vals.mod.images,
                modLinks:          !!vals.mod.links,
                modNotifyPolicy:   vals.mod.notifyPolicy ?? DomainModNotifyPolicy.Pending,
            };

            // Prepare config, keeping only key and value from each item (other fields are readonly and shouldn't be
            // included)
            const configuration = this.config?.items.map(i => ({key: i.key, value: i.value}));

            // Collect IDs of enabled IdPs
            const federatedIdpIds = this.cfgSvc.staticConfig.federatedIdps
                ?.filter((_, idx) => vals.auth.fedIdps?.[idx])
                .map(idp => idp.id);

            // Collect {id, config} of enabled extensions
            const extensions = this.rsExtensions.hasValue() ?
                this.rsExtensions.value()
                    ?.map((cfgEx, idx) => {
                        const vEx: ExtensionValue = vals.extensions[String(idx)];
                        return {id: cfgEx.id, enabled: vEx.enabled, config: vEx.config};
                    })
                    .filter(e => e.enabled)
                    .map(e => ({id: e.id, config: e.config})) :
                undefined;

            // Run creation/updating with the API
            (this.isNew ?
                    this.api.domainNew({domain, configuration, federatedIdpIds, extensions}) :
                    this.api.domainUpdate(dom!.id!, {domain, configuration, federatedIdpIds, extensions}))
                .pipe(this.saving.processing())
                .subscribe(newDomain => {
                    // Add a success toast
                    this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});
                    // Reload the current domain
                    this.domainSelectorSvc.reload();
                    // Emit a domain event
                    this.domainEventSvc.events.next({kind: this.isNew ? 'create' : 'update', domain});
                    // Navigate to the edited/created domain
                    return this.router.navigate([Paths.manage.domains, newDomain.id]);
                });
        }
    }
}
