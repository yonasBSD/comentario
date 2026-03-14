import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainEditAuthComponent } from './domain-edit-auth.component';
import { provideMockDocsService } from '../../../../../_testing/_mocks';

describe('DomainEditAuthComponent', () => {

    let component: DomainEditAuthComponent;
    let fixture: ComponentFixture<DomainEditAuthComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DomainEditAuthComponent],
            providers: [
                provideMockDocsService(),
            ],
        })
            .compileComponents();

        fixture = TestBed.createComponent(DomainEditAuthComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
