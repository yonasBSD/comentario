import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainExportComponent } from './domain-export.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockConfigService, provideMockDomainSelectorService } from '../../../../_utils/_mocks.spec';

describe('DomainExportComponent', () => {

    let component: DomainExportComponent;
    let fixture: ComponentFixture<DomainExportComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainExportComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockDomainSelectorService(),
                    provideMockConfigService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainExportComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
