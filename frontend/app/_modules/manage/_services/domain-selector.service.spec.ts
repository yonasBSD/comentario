import { TestBed } from '@angular/core/testing';
import { DomainSelectorService } from './domain-selector.service';
import { provideMockApiGeneralService, provideMockLocalSettingService, provideMockPrincipalService } from '../../../_testing/_mocks';

describe('DomainSelectorService', () => {

    let service: DomainSelectorService;

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                // Need to explicitly declare the service as provider because it's scoped to the module
                DomainSelectorService,
                provideMockApiGeneralService(),
                provideMockLocalSettingService(),
                provideMockPrincipalService(),
            ],
        });
        service = TestBed.inject(DomainSelectorService);
    });

    it('is created', () => {
        expect(service).toBeTruthy();
    });
});
