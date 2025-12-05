import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainImportComponent } from './domain-import.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockConfigService, provideMockDomainSelectorService } from '../../../../_utils/_mocks.spec';

describe('DomainImportComponent', () => {

    let component: DomainImportComponent;
    let fixture: ComponentFixture<DomainImportComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainImportComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockDomainSelectorService(),
                    provideMockConfigService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainImportComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
