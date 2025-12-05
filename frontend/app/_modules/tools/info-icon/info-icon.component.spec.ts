import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InfoIconComponent } from './info-icon.component';
import { provideMockDocsService } from '../../../_utils/_mocks.spec';

describe('InfoIconComponent', () => {

    let component: InfoIconComponent;
    let fixture: ComponentFixture<InfoIconComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [InfoIconComponent],
                providers: [
                    provideMockDocsService(),
                ],
            })
            .compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(InfoIconComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
