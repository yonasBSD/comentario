import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainEditGeneralComponent } from './domain-edit-general.component';

describe('DomainEditGeneralComponent', () => {

    let component: DomainEditGeneralComponent;
    let fixture: ComponentFixture<DomainEditGeneralComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainEditGeneralComponent],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainEditGeneralComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
