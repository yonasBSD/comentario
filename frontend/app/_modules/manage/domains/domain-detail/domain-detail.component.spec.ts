import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainDetailComponent } from './domain-detail.component';
import { provideMockDomainSelectorService } from '../../../../_utils/_mocks.spec';

describe('DomainDetailComponent', () => {

    let component: DomainDetailComponent;
    let fixture: ComponentFixture<DomainDetailComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainDetailComponent],
                providers: [
                    provideMockDomainSelectorService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(DomainDetailComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
