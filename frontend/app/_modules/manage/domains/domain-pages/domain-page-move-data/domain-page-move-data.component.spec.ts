import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainPageMoveDataComponent } from './domain-page-move-data.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockDialogService, provideMockDomainSelectorService } from '../../../../../_utils/_mocks.spec';

describe('DomainPageMoveDataComponent', () => {

    let component: DomainPageMoveDataComponent;
    let fixture: ComponentFixture<DomainPageMoveDataComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainPageMoveDataComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockDialogService(),
                    provideMockDomainSelectorService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainPageMoveDataComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
