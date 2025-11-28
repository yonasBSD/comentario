import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { DomainPageEditComponent } from './domain-page-edit.component';
import { provideMockApiGeneralService, provideMockDomainSelectorService, provideMockToastService } from '../../../../../_utils/_mocks.spec';

describe('DomainPageEditComponent', () => {

    let component: DomainPageEditComponent;
    let fixture: ComponentFixture<DomainPageEditComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [RouterModule.forRoot([]), ReactiveFormsModule, DomainPageEditComponent],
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
