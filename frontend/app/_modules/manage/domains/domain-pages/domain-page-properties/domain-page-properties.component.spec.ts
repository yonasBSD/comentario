import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainPagePropertiesComponent } from './domain-page-properties.component';
import { provideMockApiGeneralService, provideMockDomainSelectorService } from '../../../../../_testing/_mocks';

describe('DomainPagePropertiesComponent', () => {

    let component: DomainPagePropertiesComponent;
    let fixture: ComponentFixture<DomainPagePropertiesComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DomainPagePropertiesComponent],
            providers: [
                provideMockApiGeneralService(),
                provideMockDomainSelectorService(),
            ],
        })
            .compileComponents();
        fixture = TestBed.createComponent(DomainPagePropertiesComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
