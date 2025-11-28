import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { DomainEditModerationComponent } from './domain-edit-moderation.component';

describe('DomainEditModerationComponent', () => {

    let component: DomainEditModerationComponent;
    let fixture: ComponentFixture<DomainEditModerationComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    FontAwesomeTestingModule,
                    ReactiveFormsModule,
                    DomainEditModerationComponent,
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainEditModerationComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('formGroup', new FormGroup({
            anonymous:     new FormControl(false),
            authenticated: new FormControl(false),
            numCommentsOn: new FormControl(false),
            numComments:   new FormControl(0),
            userAgeDaysOn: new FormControl(false),
            userAgeDays:   new FormControl(0),
            links:         new FormControl(false),
            images:        new FormControl(false),
            notifyPolicy:  new FormControl(''),
        }));
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});
