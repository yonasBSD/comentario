import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { DomainPageEditComponent } from './domain-page-edit.component';
import { provideMockApiGeneralService, provideMockDomainSelectorService, provideMockToastService } from '../../../../../_testing/_mocks';

describe('DomainPageEditComponent', () => {

    let component: DomainPageEditComponent;
    let fixture: ComponentFixture<DomainPageEditComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [RouterModule.forRoot([]), DomainPageEditComponent],
            providers: [
                provideMockApiGeneralService(),
                provideMockToastService(),
                provideMockDomainSelectorService(),
            ],
        })
            .compileComponents();

        fixture = TestBed.createComponent(DomainPageEditComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
