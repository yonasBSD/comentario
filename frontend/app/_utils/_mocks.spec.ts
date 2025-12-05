import { Directive, input, signal, ValueProvider } from '@angular/core';
import { ActivatedRoute, ParamMap } from '@angular/router';
import { Observable, of, Subject } from 'rxjs';
import { HighlightLoader } from 'ngx-highlightjs';
import { DomainMeta, DomainSelectorService } from '../_modules/manage/_services/domain-selector.service';
import { ProcessingStatus } from './processing-status';
import { ConfigService } from '../_services/config.service';
import { DynamicConfig } from '../_models/config';
import { LocalSettingService } from '../_services/local-setting.service';
import { ViewFilterSortService } from '../_services/view-filter-sort.service';
import { ApiGeneralService, Configuration } from '../../generated-api';
import { ToastService } from '../_services/toast.service';
import { AuthService } from '../_services/auth.service';
import { PrincipalService } from '../_services/principal.service';
import { NgbModal, NgbModalRef } from '@ng-bootstrap/ng-bootstrap';
import { PluginService } from '../_modules/plugin/_services/plugin.service';
import { CommentService } from '../_modules/manage/_services/comment.service';
import { DialogService } from '../_modules/manage/_services/dialog.service';
import { DomainEventService } from '../_modules/manage/_services/domain-event.service';
import { PluginMessageService } from '../_modules/plugin/_services/plugin-message.service';
import { DocsService } from '../_services/docs.service';
import { Sort } from '../_modules/manage/_models/sort';

/**
     * Create a mock for the given instance.
     */
export const mockClass = <T>(instance: any, props?: Record<string, any>, methods?: (keyof T)[]): T => {
    // Create a new mocked type
    const H = new Function() as any;
    H.prototype = instance.prototype;
    const mock = new H();

    // Add a mock for each key
    (methods ?? [])
        .concat(Reflect.ownKeys(instance.prototype).filter((k): k is string => typeof k === 'string') as (keyof T)[])
        .forEach(k => {
            try {
                mock[k] = jasmine.createSpy('mock.' + String(k));
            } catch {
                // Ignore
            }
        });

    // Add the required properties
    if (props) {
        Object.entries(props).forEach(([k, v]) => {
            Object.defineProperty(mock, k, {writable: true});
            mock[k] = v;
        });
    }
    return mock;
};

export const mockProvider = (provide: any, props?: Record<string, any>, methods?: string[]): ValueProvider =>
    ({provide, useValue: mockClass(provide, props, methods)});

export const mockParamMap = (values: Record<string, string>): ParamMap => {
    const pm: ParamMap = {
        ...values,
        has: (name: string): boolean => name in pm,
        get: (name: string): string | null => (pm as any)[name] ?? null,
        getAll: (name: string): string[] => [(pm as any)[name]],
        get keys() {
            return Object.keys(pm);
        },
    };
    return pm;
};

export const provideMockConfiguration = () => ({provide: Configuration, useValue: new Configuration()});

export const provideMockConfigService = () => mockProvider(
    ConfigService,
    {
        staticConfig: {
            baseUrl:              '',
            baseDocsUrl:          'https://docs.base.url',
            termsOfServiceUrl:    '',
            privacyPolicyUrl:     '',
            version:              '',
            buildDate:            '',
            serverTime:           '',
            dbVersion:            '',
            defaultLangId:        '',
            homeContentUrl:       '',
            federatedIdps:        [],
            resultPageSize:       25,
            uiLanguages:          [{id: 'en', nameEnglish: 'English', nameNative: 'English', isFrontendLanguage: true}],
            liveUpdateEnabled:    true,
            maxImportFileSize:    2000,
            pageViewStatsEnabled: true,
            pageViewStatsMaxDays: 42,
        },
        pluginConfig: {
            plugins: [],
        },
        latestRelease:       of({name: '', version: '', pageUrl: ''}),
        isUpgradable:        of(false),
        extensions:          of([]),
        dynamicConfig:       of(new DynamicConfig()),
        dynamicConfigSignal: signal(new DynamicConfig()),
        canLoadMore:         () => false,
    });

export const provideMockAuthService = () => mockProvider(
    AuthService,
    {
        login:         () => of({}),
        loginViaToken: () => of({}),
        logout:        () => of(undefined),
        update:        () => undefined,
    });

export const provideMockCommentService = () => mockProvider(
    CommentService,
    {countPending: of(0)});

export const provideMockPrincipalService = () => mockProvider(
    PrincipalService,
    {
        principal$:  of({}),
        principal:   signal(undefined),
        updatedTime: signal(0),
    });

export const provideMockToastService = () => mockProvider(ToastService);

export const provideMockDomainSelectorService = (domainEmitter?: Observable<DomainMeta>) => mockProvider(
    DomainSelectorService,
    {
        domainLoading:    new ProcessingStatus(),
        domainMetaSignal: signal(undefined),
        domainMeta:       () => domainEmitter || of(new DomainMeta()),
    });

export const provideMockDomainEventService = () => mockProvider(DomainEventService, {events: new Subject()});

export const provideMockLocalSettingService = () => mockProvider(
    LocalSettingService,
    {
        load:         () => of(undefined),
        restoreValue: () => ({}),
    });

export const provideMockViewFilterSortService = () => mockProvider(
    ViewFilterSortService,
    {
        filterSignal: (_key: string, _form: any, sort: Sort<string>) => signal({sort}),
    });

export const provideMockDialogService = () => mockProvider(
    DialogService,
    {confirm: new Promise(resolve => resolve(true))});

export const provideMockPluginService = () => mockProvider(
    PluginService,
    {
        pluginConfig:       () => undefined,
        pluginAvailable:    () => of(false),
        uiPlugsForLocation: () => undefined,
    });

export const provideMockPluginMessageService = () => mockProvider(PluginMessageService);

export const provideMockDocsService = () => mockProvider(
    DocsService,
    {
        getEmbedPageUrl: () => 'foo',
        getPageUrl:      () => 'bar',
        urlAbout:        'about',
        urlHome:         'home',
    });

export const provideMockApiGeneralService = () => mockProvider(
    ApiGeneralService,
    {
        configGet:           () => of({staticConfig: {}, pluginConfig: {}}),
        configExtensionsGet: () => of({extensions: undefined}),
        dashboardTotals:     () => of({}),
        dashboardDailyStats: () => of({}),
        domainList:          () => of({domains: []}),
        domainPageList:      () => of({pages: []}),
        userList:            () => of({}),
    });

export const provideMockActivatedRoute = (params: Record<string, string> = {}) => mockProvider(
    ActivatedRoute,
    {
        snapshot: {
            data:          {plug: {componentTag: 'p'}},
            queryParamMap: mockParamMap(params),
        },
    });

@Directive({
    // eslint-disable-next-line @angular-eslint/directive-selector
    selector: '[highlight]',
    standalone: true,
})
export class MockHighlightDirective {
    readonly highlight = input<string>();
    readonly language = input<string>();
}

export const provideMockHighlightLoaderStub = () => mockProvider(
    HighlightLoader,
    {
        ready: new Promise(resolve => resolve({highlight: () => ({})})),
    });


export const provideMockNgbModal = (getRef?: () => NgbModalRef) => mockProvider(
    NgbModal,
    {
        open:          getRef ?? (() => mockClass(NgbModalRef)),
        hasOpenModals: () => false,
    });
